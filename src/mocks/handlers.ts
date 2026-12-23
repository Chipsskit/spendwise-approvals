import { delay, http, HttpResponse } from 'msw'
import type { PathParams } from 'msw'
import { z } from 'zod'
import type { ApiProblem } from '@/api/problem.ts'
import { claimActionSchema, claimPayloadSchema } from '@/domain/schemas.ts'
import type { Claim, ClaimAction, ClaimPayload, User } from '@/domain/schemas.ts'
import { checkPermission, needsComment } from '@/domain/workflow.ts'
import type { Db } from './db.ts'
import { costCentres, exchangeRates, users } from './organisation.ts'
import type { Scenario } from './scenario.ts'

/** The demo REST API. The app only knows its URLs and JSON, so a real server could take over unchanged. */

type ServerProblem = Exclude<ApiProblem, { code: 'OFFLINE' | 'UNEXPECTED' }>

const STATUS_CODES: Record<ServerProblem['code'], number> = {
  VERSION_CONFLICT: 409,
  INVALID_FIELDS: 422,
  NOT_ALLOWED: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
}

/** Thrown anywhere below to end the request. `endpoint` turns it into an HTTP response. */
class RequestProblem extends Error {
  readonly body: ServerProblem
  constructor(body: ServerProblem) {
    super(body.message)
    this.body = body
  }
}

const listParam = z
  .string()
  .transform((text) => text.split(',').filter(Boolean))
  .catch([])

const querySchema = z.object({
  search: z.string().catch(''),
  statuses: listParam,
  costCentreIds: listParam,
  flaggedOnly: z
    .literal('true')
    .transform(() => true)
    .catch(false),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .nullable()
    .catch(null),
  sort: z.enum(['submittedAt', 'totalPaise', 'submitter']).catch('submittedAt'),
  direction: z.enum(['asc', 'desc']).catch('desc'),
})

const decisionSchema = z.object({
  action: claimActionSchema,
  comment: z.string().trim().max(500).nullable(),
  version: z.number().int(),
})

export interface HandlerOptions {
  db: Db
  getScenario?: () => Scenario
  latencyMs?: number
}

interface Context {
  user: User
  request: Request
  params: PathParams
}

export function createHandlers({
  db,
  getScenario = () => 'normal',
  latencyMs = 0,
}: HandlerOptions) {
  /** Wraps every route: waits, fails if the scenario says so, finds the caller, and formats errors. */
  function endpoint(run: (context: Context) => object | Promise<object>, successStatus = 200) {
    return async ({ request, params }: { request: Request; params: PathParams }) => {
      const scenario = getScenario()
      await delay(scenario === 'slow' ? 2_500 : latencyMs)
      try {
        // The directory always loads: without it there is no header, and no way to switch this off again.
        const canFail = !request.url.endsWith('/api/reference')
        if (canFail && scenario === (request.method === 'GET' ? 'read_errors' : 'write_errors')) {
          throw new RequestProblem({
            code: 'SERVER_ERROR',
            message: 'The server could not finish that. Nothing was changed.',
          })
        }
        // A real API would read a signed session cookie. The demo trusts a header: it protects nothing.
        const user = db.findUser(request.headers.get('x-demo-user'))
        if (!user) throw new RequestProblem({ code: 'NOT_ALLOWED', message: 'Unknown user.' })
        return HttpResponse.json(await run({ user, request, params }), { status: successStatus })
      } catch (error) {
        if (!(error instanceof RequestProblem)) throw error
        return HttpResponse.json(error.body, { status: STATUS_CODES[error.body.code] })
      }
    }
  }

  function findVisibleClaim(user: User, id: string): Claim {
    const claim = db.findClaim(id)
    // The same answer for "missing" and "not yours", so nobody can probe which claims exist.
    if (!claim || !db.canSee(user, claim)) {
      throw new RequestProblem({
        code: 'NOT_FOUND',
        message: `There is no claim ${id} that you can open.`,
      })
    }
    return claim
  }

  function findClaimForChange(user: User, id: string, action: ClaimAction, version: number): Claim {
    if (getScenario() === 'conflict') letSomeoneElseDecideFirst(id)
    const claim = findVisibleClaim(user, id)
    if (claim.version !== version) {
      throw new RequestProblem({
        code: 'VERSION_CONFLICT',
        message: `${claim.id} changed while you had it open.`,
        changedBy: db.userName(claim.history.at(-1)?.actorId ?? ''),
      })
    }
    const permission = checkPermission(user, action, claim, db.managedBy(user))
    if (!permission.allowed) {
      throw new RequestProblem({ code: 'NOT_ALLOWED', message: permission.reason })
    }
    return claim
  }

  /** Creates a real conflict: another person acts on the claim just before this request is handled. */
  function letSomeoneElseDecideFirst(id: string): void {
    const claim = db.findClaim(id)
    const other = db.findUser(claim?.status === 'pending_finance' ? 'u-harish' : 'u-meera')
    if (claim && other && claim.status.startsWith('pending')) db.act(other, claim, 'approve', null)
  }

  async function readPayload(request: Request): Promise<ClaimPayload> {
    const message = 'Some details need another look.'
    const parsed = claimPayloadSchema.safeParse(await request.json())
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }))
      throw new RequestProblem({ code: 'INVALID_FIELDS', message, fields })
    }
    // Only the server can check this one: its clock decides what "today" is, not the visitor's.
    const index = parsed.data.lines.findIndex((line) => line.date > db.today())
    if (index >= 0) {
      const fields = [{ path: `lines.${index}.date`, message: 'This date is in the future.' }]
      throw new RequestProblem({ code: 'INVALID_FIELDS', message, fields })
    }
    return parsed.data
  }

  return [
    http.get(
      '*/api/reference',
      endpoint(() => ({ users, costCentres, exchangeRates })),
    ),

    http.get(
      '*/api/overview',
      endpoint(({ user, request }) => {
        const period = new URL(request.url).searchParams.get('period')
        return db.overview(user, period === 'previous' ? 'previous' : 'current')
      }),
    ),

    http.get(
      '*/api/review-queue',
      endpoint(({ user }) => db.reviewQueue(user)),
    ),

    http.get(
      '*/api/budgets/:costCentreId',
      endpoint(({ params }) => db.currentBudget(String(params.costCentreId))),
    ),

    http.get(
      '*/api/claims',
      endpoint(({ user, request }) =>
        db.search(user, querySchema.parse(Object.fromEntries(new URL(request.url).searchParams))),
      ),
    ),

    http.get(
      '*/api/claims/:id',
      endpoint(({ user, params }) => findVisibleClaim(user, String(params.id))),
    ),

    http.post(
      '*/api/claims',
      endpoint(async ({ user, request }) => db.create(user, await readPayload(request)), 201),
    ),

    http.put(
      '*/api/claims/:id',
      endpoint(async ({ user, request, params }) => {
        const version = Number(request.headers.get('if-match'))
        const claim = findClaimForChange(user, String(params.id), 'resubmit', version)
        return db.resubmit(user, claim, await readPayload(request))
      }),
    ),

    http.post(
      '*/api/claims/:id/decisions',
      endpoint(async ({ user, request, params }) => {
        const parsed = decisionSchema.safeParse(await request.json())
        if (!parsed.success || (needsComment(parsed.data.action) && !parsed.data.comment)) {
          throw new RequestProblem({
            code: 'INVALID_FIELDS',
            message: 'Say why, so the claim owner knows what to do.',
            fields: [{ path: 'comment', message: 'Write a reason.' }],
          })
        }
        const { action, comment, version } = parsed.data
        const claim = findClaimForChange(user, String(params.id), action, version)
        return db.act(user, claim, action, comment)
      }),
    ),
  ]
}
