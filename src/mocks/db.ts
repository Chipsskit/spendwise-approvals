import {
  getElapsedShare,
  getFiscalQuarter,
  getPreviousFiscalQuarter,
  toIsoDate,
} from '@/domain/dates.ts'
import type { FiscalQuarter } from '@/domain/dates.ts'
import { convertToPaise } from '@/domain/money.ts'
import { checkPolicy, getTotalPaise } from '@/domain/policy.ts'
import type { PreviousLine } from '@/domain/policy.ts'
import { claimSchema } from '@/domain/schemas.ts'
import type {
  Budget,
  Claim,
  ClaimAction,
  ClaimPayload,
  ClaimSummary,
  Overview,
  User,
} from '@/domain/schemas.ts'
import { buildTree, expandSelection, getLeafIdsUnder } from '@/domain/tree.ts'
import { getNextStatus, isPending } from '@/domain/workflow.ts'
import { costCentres, exchangeRates, users } from './organisation.ts'
import { createSeedClaims } from './seed.ts'

/** The demo "database": seeded claims in memory, with changes saved to localStorage so a refresh keeps them. */

const STORAGE_KEY = 'spendwise.changes'
const tree = buildTree(costCentres)

export type ChangeStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface ClaimQuery {
  search: string
  statuses: string[]
  costCentreIds: string[]
  flaggedOnly: boolean
  month: string | null
  sort: 'submittedAt' | 'totalPaise' | 'submitter'
  direction: 'asc' | 'desc'
}

export function toSummary({
  lines,
  findings,
  history: _h,
  purpose: _p,
  updatedAt: _u,
  ...claim
}: Claim): ClaimSummary {
  return { ...claim, lineCount: lines.length, findingCount: findings.length }
}

export interface DbOptions {
  /** Passed in, not read from the system, so a test can stop time. */
  clock?: () => Date
  count?: number
  store?: ChangeStore
}

export function createDb({ clock = () => new Date(), count, store }: DbOptions = {}) {
  const today = (): string => toIsoDate(clock())
  let claims = new Map<string, Claim>()
  let changedIds = new Set<string>()

  function load(): void {
    claims = new Map(createSeedClaims({ now: clock(), count }).map((claim) => [claim.id, claim]))
    changedIds = new Set()
    const saved = claimSchema.array().safeParse(readJson(store?.getItem(STORAGE_KEY)))
    if (!saved.success) return
    for (const claim of saved.data) {
      claims.set(claim.id, claim)
      changedIds.add(claim.id)
    }
  }
  load()

  function save(claim: Claim): Claim {
    claims.set(claim.id, claim)
    changedIds.add(claim.id)
    store?.setItem(STORAGE_KEY, JSON.stringify([...changedIds].map((id) => claims.get(id))))
    return claim
  }

  const userName = (id: string): string => users.find((user) => user.id === id)?.name ?? 'Unknown'

  const managedBy = (user: User): Set<string> =>
    user.role === 'employee' ? new Set() : getLeafIdsUnder(tree, user.costCentreId)

  function canSee(user: User, claim: Claim): boolean {
    if (user.role === 'finance' || claim.submitterId === user.id) return true
    return user.role === 'manager' && managedBy(user).has(claim.costCentreId)
  }

  function visibleTo(user: User): Claim[] {
    const managed = managedBy(user) // worked out once, not once per claim
    return [...claims.values()].filter(
      (claim) =>
        user.role === 'finance' ||
        claim.submitterId === user.id ||
        (user.role === 'manager' && managed.has(claim.costCentreId)),
    )
  }

  function search(user: User, query: ClaimQuery): ClaimSummary[] {
    const text = query.search.trim().toLowerCase()
    const costCentreIds = expandSelection(tree, query.costCentreIds)
    const matches = visibleTo(user).filter(
      (claim) =>
        (query.statuses.length === 0 || query.statuses.includes(claim.status)) &&
        (query.costCentreIds.length === 0 || query.costCentreIds.includes(claim.costCentreId)) &&
        (!query.flaggedOnly || claim.findings.length > 0) &&
        (!query.month || toIsoDate(new Date(claim.submittedAt)).startsWith(query.month)) &&
        (text === '' ||
          claim.id.toLowerCase().includes(text) ||
          claim.title.toLowerCase().includes(text) ||
          userName(claim.submitterId).toLowerCase().includes(text)),
    )

    const sign = query.direction === 'asc' ? 1 : -1
    const compare: Record<ClaimQuery['sort'], (a: Claim, b: Claim) => number> = {
      submittedAt: (a, b) => a.submittedAt.localeCompare(b.submittedAt),
      totalPaise: (a, b) => a.totalPaise - b.totalPaise,
      submitter: (a, b) => userName(a.submitterId).localeCompare(userName(b.submitterId)),
    }
    // The id breaks ties, so equal rows never swap places between two requests.
    return matches
      .toSorted((a, b) => sign * compare[query.sort](a, b) || a.id.localeCompare(b.id))
      .map(toSummary)
  }

  function reviewQueue(user: User): ClaimSummary[] {
    const status = user.role === 'finance' ? 'pending_finance' : 'pending_manager'
    return visibleTo(user)
      .filter(
        (claim) =>
          claim.status === status && claim.submitterId !== user.id && user.role !== 'employee',
      )
      .toSorted((a, b) => a.submittedAt.localeCompare(b.submittedAt))
      .map(toSummary)
  }

  function budgetFor(costCentreId: string, quarter: FiscalQuarter): Budget {
    const leaves = getLeafIdsUnder(tree, costCentreId)
    const budget: Budget = { costCentreId, budgetPaise: 0, approvedPaise: 0, pendingPaise: 0 }
    for (const centre of costCentres)
      if (leaves.has(centre.id)) budget.budgetPaise += centre.quarterlyBudgetPaise
    for (const claim of claims.values()) {
      const date = toIsoDate(new Date(claim.submittedAt))
      if (!leaves.has(claim.costCentreId) || date < quarter.start || date > quarter.end) continue
      if (claim.status === 'approved') budget.approvedPaise += claim.totalPaise
      else if (isPending(claim.status)) budget.pendingPaise += claim.totalPaise
    }
    return budget
  }

  function overview(user: User, period: 'current' | 'previous'): Overview {
    const now = clock()
    const quarter = period === 'current' ? getFiscalQuarter(now) : getPreviousFiscalQuarter(now)
    const visible = visibleTo(user)
    const roots =
      user.role === 'finance'
        ? costCentres.filter((item) => item.parentId === null)
        : costCentres.filter((item) => item.parentId === user.costCentreId)

    const months = new Map<string, number>()
    for (let back = 11; back >= 0; back--) {
      months.set(toIsoDate(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7), 0)
    }
    for (const claim of visible) {
      const month = toIsoDate(new Date(claim.submittedAt)).slice(0, 7)
      const total = months.get(month)
      if (total !== undefined && claim.status === 'approved')
        months.set(month, total + claim.totalPaise)
    }

    const queue = reviewQueue(user)
    return {
      period: { ...quarter, elapsedShare: getElapsedShare(quarter, today()) },
      departments: roots.map((root) => budgetFor(root.id, quarter)),
      months: [...months].map(([month, approvedPaise]) => ({ month, approvedPaise })),
      longestWaiting: queue.slice(0, 5),
      pendingCount: queue.length,
    }
  }

  /** The server works everything out again. Totals and findings sent by a browser are never trusted. */
  function evaluate(payload: ClaimPayload, submitterId: string, claimId: string) {
    const lines = payload.lines.map((line) => ({
      ...line,
      amountPaise: convertToPaise(line.amountMinor, line.currency, exchangeRates),
    }))
    const previousLines: PreviousLine[] = [...claims.values()]
      .filter(
        (claim) =>
          claim.submitterId === submitterId &&
          claim.id !== claimId &&
          claim.status !== 'withdrawn' &&
          claim.status !== 'rejected',
      )
      .flatMap((claim) =>
        claim.lines.map(({ date, category, amountPaise }) => ({
          claimId: claim.id,
          date,
          category,
          amountPaise,
        })),
      )
    return {
      lines,
      totalPaise: getTotalPaise(lines),
      findings: checkPolicy({ lines, submittedOn: today(), previousLines }),
    }
  }

  function create(user: User, payload: ClaimPayload): Claim {
    const highest = Math.max(...[...claims.keys()].map((id) => Number(id.slice(4))))
    const id = `CLM-${highest + 1}`
    const at = clock().toISOString()
    return save({
      ...payload,
      ...evaluate(payload, user.id, id),
      id,
      submitterId: user.id,
      status: 'pending_manager',
      submittedAt: at,
      updatedAt: at,
      version: 1,
      history: [
        {
          id: `${id}-0`,
          at,
          actorId: user.id,
          action: 'submit',
          toStatus: 'pending_manager',
          comment: null,
        },
      ],
    })
  }

  function resubmit(user: User, claim: Claim, payload: ClaimPayload): Claim {
    return act(
      user,
      { ...claim, ...payload, ...evaluate(payload, user.id, claim.id) },
      'resubmit',
      null,
    )
  }

  function act(user: User, claim: Claim, action: ClaimAction, comment: string | null): Claim {
    const toStatus = getNextStatus(claim, action)
    if (!toStatus) throw new Error(`${action} is not possible from ${claim.status}`)
    const at = clock().toISOString()
    return save({
      ...claim,
      status: toStatus,
      updatedAt: at,
      version: claim.version + 1,
      history: [
        ...claim.history,
        {
          id: `${claim.id}-${claim.history.length}`,
          at,
          actorId: user.id,
          action,
          toStatus,
          comment,
        },
      ],
    })
  }

  return {
    findUser: (id: string | null) => users.find((user) => user.id === id),
    findClaim: (id: string) => claims.get(id),
    userName,
    managedBy,
    canSee,
    search,
    reviewQueue,
    overview,
    currentBudget: (costCentreId: string) => budgetFor(costCentreId, getFiscalQuarter(clock())),
    create,
    resubmit,
    act,
    today,
    reset: () => {
      store?.removeItem(STORAGE_KEY)
      load()
    },
  }
}

export type Db = ReturnType<typeof createDb>

function readJson(text: string | null | undefined): unknown {
  try {
    return JSON.parse(text ?? '[]')
  } catch {
    return []
  }
}
