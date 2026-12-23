import { getResponse } from 'msw'
import { rupees } from '@/domain/money.ts'
import type { Claim, ClaimSummary } from '@/domain/schemas.ts'
import { buildOtherLine } from '@/test/builders.ts'
import { createDb } from './db.ts'
import type { ChangeStore } from './db.ts'
import { createHandlers } from './handlers.ts'

/** Contract tests: what any real backend would have to do to replace the demo API. */

const clock = () => new Date('2026-12-15T10:00:00+05:30')
const LUNCH = 'CLM-10063'

function createApi(store?: ChangeStore) {
  const db = createDb({ clock, count: 60, store })
  const handlers = createHandlers({ db })
  return async (user: string, method: string, path: string, body?: unknown, headers = {}) => {
    const request = new Request(`https://demo.test/api${path}`, {
      method,
      headers: { 'x-demo-user': user, 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const response = await getResponse(handlers, request)
    if (!response) throw new Error(`No handler for ${method} ${path}`)
    return { status: response.status, body: await response.json() }
  }
}

const payload = (overrides = {}) => ({
  title: 'Cables',
  purpose: 'For the test bench',
  costCentreId: 'eng-tools',
  lines: [buildOtherLine({ amountMinor: rupees(700), amountPaise: rupees(700) })],
  ...overrides,
})
const approve = (version: number) => ({ action: 'approve', comment: null, version })

describe('who can see what', () => {
  it('shows employees only their own claims', async () => {
    const api = createApi()
    const { body } = await api('u-ananya', 'GET', '/claims')
    expect(new Set(body.map((claim: ClaimSummary) => claim.submitterId))).toEqual(
      new Set(['u-ananya']),
    )
  })

  it('gives the same answer for a hidden claim and a missing one', async () => {
    const api = createApi()
    const hidden = await api('u-ananya', 'GET', `/claims/${LUNCH}`)
    const missing = await api('u-ananya', 'GET', '/claims/CLM-99999')
    expect(hidden.status).toBe(404)
    expect(missing.status).toBe(404)
    expect(hidden.body.code).toBe(missing.body.code)
  })

  it('refuses a request without a known user', async () => {
    expect((await createApi()('nobody', 'GET', '/claims')).status).toBe(403)
  })
})

describe('decisions', () => {
  it('refuses a stale version with 409 and names who changed it', async () => {
    const api = createApi()
    await api('u-vikram', 'POST', `/claims/${LUNCH}/decisions`, approve(1))
    const second = await api('u-vikram', 'POST', `/claims/${LUNCH}/decisions`, approve(1))
    expect(second).toMatchObject({
      status: 409,
      body: { code: 'VERSION_CONFLICT', changedBy: 'Vikram Menon' },
    })
  })

  it('checks permission on the server, whatever the browser shows', async () => {
    const result = await createApi()('u-farah', 'POST', `/claims/${LUNCH}/decisions`, approve(1))
    expect(result).toMatchObject({ status: 403, body: { code: 'NOT_ALLOWED' } })
  })

  it('needs a reason to reject', async () => {
    const body = { action: 'reject', comment: '  ', version: 1 }
    const result = await createApi()('u-vikram', 'POST', `/claims/${LUNCH}/decisions`, body)
    expect(result).toMatchObject({ status: 422, body: { fields: [{ path: 'comment' }] } })
  })
})

describe('new claims', () => {
  it('ignores the converted amount sent by the browser and works it out again', async () => {
    const line = buildOtherLine({ currency: 'USD', amountMinor: 10_000, amountPaise: 1 })
    const { status, body } = await createApi()(
      'u-ananya',
      'POST',
      '/claims',
      payload({ lines: [line] }),
    )
    expect(status).toBe(201)
    expect(body).toMatchObject({ totalPaise: rupees(8_750), status: 'pending_manager', version: 1 })
  })

  it('finds a duplicate in an earlier claim, which the form cannot know about', async () => {
    const api = createApi()
    const first = await api('u-ananya', 'POST', '/claims', payload())
    const second = await api('u-ananya', 'POST', '/claims', payload())
    expect(first.body.findings).toEqual([])
    expect(second.body.findings[0]).toMatchObject({ ruleId: 'possible-duplicate' })
    expect(second.body.findings[0].message).toContain(first.body.id)
  })

  it('uses its own clock to refuse future dates', async () => {
    const lines = [buildOtherLine({ date: '2026-12-16' })]
    const result = await createApi()('u-ananya', 'POST', '/claims', payload({ lines }))
    expect(result).toMatchObject({ status: 422, body: { fields: [{ path: 'lines.0.date' }] } })
  })
})

it('sorts by amount and filters by a whole branch of the cost-centre tree', async () => {
  const { body } = await createApi()(
    'u-farah',
    'GET',
    '/claims?costCentreIds=eng&sort=totalPaise&direction=asc',
  )
  const claims = body as ClaimSummary[]
  expect(claims.length).toBeGreaterThan(5)
  expect(claims.every((claim) => claim.costCentreId.startsWith('eng-'))).toBe(true)
  const totals = claims.map((claim) => claim.totalPaise)
  expect(totals).toEqual(totals.toSorted((a, b) => a - b))
})

it('keeps changes after a restart and ignores a damaged save', async () => {
  const saved = new Map<string, string>()
  const store: ChangeStore = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
    removeItem: (key) => void saved.delete(key),
  }
  await createApi(store)('u-vikram', 'POST', `/claims/${LUNCH}/decisions`, approve(1))
  const afterRestart = await createApi(store)('u-vikram', 'GET', `/claims/${LUNCH}`)
  expect((afterRestart.body as Claim).status).toBe('approved')

  for (const key of saved.keys()) saved.set(key, '{broken')
  const afterDamage = await createApi(store)('u-vikram', 'GET', `/claims/${LUNCH}`)
  expect((afterDamage.body as Claim).status).toBe('pending_manager')
})

it('never seeds an event in the future', () => {
  const db = createDb({ clock, count: 2_000 })
  const now = clock().toISOString()
  const farah = db.findUser('u-farah')
  if (!farah) throw new Error('missing persona')
  const everything = db.search(farah, {
    search: '',
    statuses: [],
    costCentreIds: [],
    flaggedOnly: false,
    month: null,
    sort: 'submittedAt',
    direction: 'desc',
  })
  for (const { id } of everything) {
    for (const event of db.findClaim(id)?.history ?? [])
      expect(event.at <= now, `${id} ${event.at}`).toBe(true)
  }
})
