import { needsFinanceApproval } from './policy.ts'
import type { Claim, ClaimAction, ClaimStatus, User } from './schemas.ts'

type RoutingInput = Pick<Claim, 'totalPaise' | 'findings'>
type NextStatus = ClaimStatus | ((claim: RoutingInput) => ClaimStatus)

/**
 * The approval workflow as a state machine. A pair that is missing from this table is an illegal move,
 * so there is one place to read, test and change the rules.
 */
const TRANSITIONS: Record<ClaimStatus, Partial<Record<ClaimAction, NextStatus>>> = {
  pending_manager: {
    approve: (claim) => (needsFinanceApproval(claim) ? 'pending_finance' : 'approved'),
    reject: 'rejected',
    request_changes: 'changes_requested',
    withdraw: 'withdrawn',
  },
  pending_finance: {
    approve: 'approved',
    reject: 'rejected',
    request_changes: 'changes_requested',
    withdraw: 'withdrawn',
  },
  changes_requested: { resubmit: 'pending_manager', withdraw: 'withdrawn' },
  approved: {},
  rejected: {},
  withdrawn: {},
}

export function getNextStatus(
  claim: RoutingInput & Pick<Claim, 'status'>,
  action: ClaimAction,
): ClaimStatus | null {
  const next = TRANSITIONS[claim.status][action]
  if (!next) return null
  return typeof next === 'function' ? next(claim) : next
}

export const isPending = (status: ClaimStatus): boolean =>
  status === 'pending_manager' || status === 'pending_finance'

/** Rejecting or sending back a claim without saying why would leave its owner stuck. */
export const needsComment = (action: ClaimAction): boolean =>
  action === 'reject' || action === 'request_changes'

export type Permission = { allowed: true } | { allowed: false; reason: string }

const ALLOWED: Permission = { allowed: true }
const deny = (reason: string): Permission => ({ allowed: false, reason })

type PermissionInput = Pick<
  Claim,
  'status' | 'submitterId' | 'costCentreId' | 'totalPaise' | 'findings'
>

/**
 * Who may do what. `managedCostCentreIds` is every cost centre under the actor's own.
 * The UI uses this to hide buttons. The server runs it again, because a hidden button is not security.
 */
export function checkPermission(
  actor: User,
  action: ClaimAction,
  claim: PermissionInput,
  managedCostCentreIds: ReadonlySet<string>,
): Permission {
  if (getNextStatus(claim, action) === null) {
    return deny('This claim has moved on, so that action is no longer available.')
  }

  const isOwner = actor.id === claim.submitterId
  switch (action) {
    case 'resubmit':
    case 'withdraw':
      return isOwner ? ALLOWED : deny('Only the person who submitted a claim can do that.')

    case 'approve':
    case 'reject':
    case 'request_changes':
      if (isOwner) return deny('You cannot review your own claim.')
      if (claim.status === 'pending_finance') {
        return actor.role === 'finance' ? ALLOWED : deny('This claim is waiting for finance.')
      }
      if (actor.role !== 'manager' || !managedCostCentreIds.has(claim.costCentreId)) {
        return deny('This claim is waiting for a manager of its cost centre.')
      }
      return ALLOWED

    default:
      return assertNever(action)
  }
}

/** Compile-time check that a switch handles every case: adding an action breaks the build here. */
function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`)
}

const ALL_ACTIONS: ClaimAction[] = ['approve', 'request_changes', 'reject', 'resubmit', 'withdraw']

export const getAvailableActions = (
  actor: User,
  claim: PermissionInput,
  managedCostCentreIds: ReadonlySet<string>,
): ClaimAction[] =>
  ALL_ACTIONS.filter(
    (action) => checkPermission(actor, action, claim, managedCostCentreIds).allowed,
  )
