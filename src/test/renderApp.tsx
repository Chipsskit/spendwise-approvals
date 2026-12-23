import { act, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/routes.tsx'
import { createStore } from '@/app/store.ts'
import { createDb } from '@/mocks/db.ts'
import { createHandlers } from '@/mocks/handlers.ts'
import { EMPLOYEE_ID, FINANCE_ID, MANAGER_ID } from '@/mocks/organisation.ts'
import type { Scenario } from '@/mocks/scenario.ts'

/** Tests run at one fixed moment, so "27 days ago" is the same today and next year. */
const NOW = new Date('2026-12-15T10:00:00+05:30')
const SEED_COUNT = 60

/** The hand-written claims come right after the generated ones, so their numbers are known. */
export const BERLIN_CLAIM = `CLM-${10_001 + SEED_COUNT}`
export const PHONES_CLAIM = `CLM-${10_001 + SEED_COUNT + 1}`
export const LUNCH_CLAIM = `CLM-${10_001 + SEED_COUNT + 2}`
export const WORKSHOP_CLAIM = `CLM-${10_001 + SEED_COUNT + 3}`

const USERS = { employee: EMPLOYEE_ID, manager: MANAGER_ID, finance: FINANCE_ID }
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] })) // Only the date. Real timers keep running.
afterEach(() => {
  vi.useRealTimers()
  server.resetHandlers()
})
afterAll(() => server.close())

interface RenderAppOptions {
  as?: keyof typeof USERS
  scenario?: Scenario
}

/**
 * Renders the whole app at a URL, talking to the demo API through real `fetch` calls. Nothing inside the app
 * is mocked, so these tests still pass after a refactor and still fail when a user would notice a difference.
 */
export function renderApp(
  url: string,
  { as = 'manager', scenario = 'normal' }: RenderAppOptions = {},
) {
  localStorage.setItem('spendwise.user', USERS[as])
  const db = createDb({ count: SEED_COUNT })
  const state = { scenario }
  server.use(...createHandlers({ db, getScenario: () => state.scenario }))

  const router = createMemoryRouter(routes, { initialEntries: [url] })
  render(
    <Provider store={createStore()}>
      <RouterProvider router={router} />
    </Provider>,
  )
  return {
    db,
    user: userEvent.setup(),
    goBack: () => act(() => router.navigate(-1)),
    getUrl: () => router.state.location.pathname + router.state.location.search,
    setScenario: (next: Scenario) => {
      state.scenario = next
    },
  }
}
