import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createStore } from '@/app/store.ts'
import { toSummary } from '@/mocks/db.ts'
import { buildClaim } from '@/test/builders.ts'
import { api } from './api.ts'
import { toApiProblem } from './problem.ts'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const [first, second, third] = [1, 2, 3].map((day) =>
  toSummary(buildClaim({ id: `CLM-${day}`, submittedAt: `2026-12-0${day}T05:00:00.000Z` })),
) as [ReturnType<typeof toSummary>, ReturnType<typeof toSummary>, ReturnType<typeof toSummary>]

/** Answers each decision only when the test says so, which makes overlapping requests predictable. */
function holdDecisions() {
  const release = new Map<string, (response: Response) => void>()
  server.use(
    http.post('*/api/claims/:id/decisions', ({ params }) => {
      return new Promise<Response>((resolve) => release.set(String(params.id), resolve))
    }),
  )
  return {
    waitForRequest: (id: string) => vi.waitFor(() => expect(release.has(id)).toBe(true)),
    answer: (id: string, response: Response) => release.get(id)?.(response),
  }
}

async function createStoreWithQueue() {
  const store = createStore()
  // initiate() also subscribes, like a mounted screen. RTK Query drops cache entries nobody is using.
  server.use(http.get('*/api/review-queue', () => HttpResponse.json([first, second, third])))
  await store.dispatch(api.endpoints.getReviewQueue.initiate())
  return {
    approve: (claimId: string) =>
      store.dispatch(
        api.endpoints.decideClaim.initiate({
          claimId,
          action: 'approve',
          comment: null,
          version: 1,
        }),
      ),
    queueIds: () =>
      api.endpoints.getReviewQueue
        .select()(store.getState())
        .data?.map((claim) => claim.id),
  }
}

const serverError = () =>
  HttpResponse.json({ code: 'SERVER_ERROR', message: 'Down' }, { status: 500 })

describe('optimistic decisions', () => {
  it('returns a refused claim to its place in the queue', async () => {
    const { approve, queueIds } = await createStoreWithQueue()
    const decisions = holdDecisions()

    const request = approve(second.id)
    expect(queueIds()).toEqual([first.id, third.id])

    await decisions.waitForRequest(second.id)
    decisions.answer(second.id, serverError())
    await request
    expect(queueIds()).toEqual([first.id, second.id, third.id])
  })

  it('leaves other decisions alone when one of two overlapping requests fails', async () => {
    const { approve, queueIds } = await createStoreWithQueue()
    const decisions = holdDecisions()

    const failing = approve(first.id)
    const succeeding = approve(second.id)
    await decisions.waitForRequest(first.id)
    await decisions.waitForRequest(second.id)
    expect(queueIds()).toEqual([third.id])

    decisions.answer(first.id, serverError())
    await failing
    expect(queueIds()).toEqual([first.id, third.id]) // `patch.undo()` would have brought back the second too

    decisions.answer(
      second.id,
      HttpResponse.json(buildClaim({ id: second.id, status: 'approved', version: 2 })),
    )
    expect(await succeeding).toHaveProperty('data.status', 'approved')
  })
})

describe('retries', () => {
  const budget = { costCentreId: 'eng', budgetPaise: 100, approvedPaise: 0, pendingPaise: 0 }
  const loadBudget = () => createStore().dispatch(api.endpoints.getBudget.initiate('eng'))

  it('tries a read three times, then gives up', async () => {
    let calls = 0
    server.use(http.get('*/api/budgets/:id', () => (calls++, serverError())))
    const { error } = await loadBudget()
    expect(calls).toBe(3)
    expect(toApiProblem(error)).toEqual({ code: 'SERVER_ERROR', message: 'Down' })
  })

  it('recovers when a later attempt works', async () => {
    let calls = 0
    server.use(
      http.get('*/api/budgets/:id', () =>
        ++calls < 3 ? serverError() : HttpResponse.json(budget),
      ),
    )
    const { data } = await loadBudget()
    expect(data).toEqual(budget)
  })

  it('does not repeat a refused read', async () => {
    let calls = 0
    server.use(
      http.get('*/api/claims/:id', () => {
        calls++
        return HttpResponse.json({ code: 'NOT_FOUND', message: 'No' }, { status: 404 })
      }),
    )
    await createStore().dispatch(api.endpoints.getClaim.initiate('CLM-1'))
    expect(calls).toBe(1)
  })

  it('never repeats a decision, because the first one may have gone through', async () => {
    let calls = 0
    server.use(http.post('*/api/claims/:id/decisions', () => (calls++, serverError())))
    const { approve } = await createStoreWithQueue()
    await approve(first.id)
    expect(calls).toBe(1)
  })
})

it('rejects a response of the wrong shape instead of passing it to the screen', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  server.use(
    http.get('*/api/budgets/:id', () =>
      HttpResponse.json({ costCentreId: 'x', budgetPaise: '100' }),
    ),
  )
  const { data, error } = await createStore().dispatch(api.endpoints.getBudget.initiate('x'))
  expect(data).toBeUndefined()
  expect(toApiProblem(error).code).toBe('UNEXPECTED')
  vi.restoreAllMocks()
})

it('reports a dropped connection in plain words', async () => {
  server.use(http.get('*/api/budgets/:id', () => HttpResponse.error()))
  const { error } = await createStore().dispatch(api.endpoints.getBudget.initiate('x'))
  expect(toApiProblem(error)).toMatchObject({ code: 'OFFLINE' })
})
