import type { Page } from '@playwright/test'
import { test as base } from 'playwright-bdd'
import { ClaimFormPage } from './pages/ClaimFormPage.ts'
import { ClaimsPage } from './pages/ClaimsPage.ts'
import { ReviewPage } from './pages/ReviewPage.ts'

export const PEOPLE = { Ananya: 'u-ananya', Vikram: 'u-vikram', Farah: 'u-farah' } as const
export type Person = keyof typeof PEOPLE
export type Scenario = 'normal' | 'slow' | 'conflict' | 'write_errors' | 'read_errors'

/** The demo data is built backwards from today, so a fixed date gives the same claims on every run. */
const TODAY = '2026-12-15T10:00:00+05:30'

interface Fixtures {
  /** Opens the app as one person, the way a login fixture would with a real sign-in. */
  openAs: (person: Person, path?: string, scenario?: Scenario) => Promise<void>
  claims: ClaimsPage
  review: ReviewPage
  claimForm: ClaimFormPage
  /** Script crashes, console errors and anything the Content-Security-Policy blocked. */
  consoleErrors: string[]
}

export const test = base.extend<Fixtures>({
  openAs: async ({ page }, use) => {
    await page.clock.setFixedTime(new Date(TODAY))
    await use(async (person, path = '/', scenario = 'normal') => {
      await page.addInitScript(
        ([user, chosenScenario]) => {
          // Only the first page load: a reload later in a test must keep what the test changed.
          if (sessionStorage.getItem('ready')) return
          sessionStorage.setItem('ready', 'yes')
          localStorage.setItem('spendwise.user', user)
          localStorage.setItem('spendwise.scenario', chosenScenario)
        },
        [PEOPLE[person], scenario] as const,
      )
      await page.goto(path)
    })
  },
  claims: async ({ page }, use) => use(new ClaimsPage(page)),
  review: async ({ page }, use) => use(new ReviewPage(page)),
  claimForm: async ({ page }, use) => use(new ClaimFormPage(page)),
  consoleErrors: async ({ page }, use) => use(await collectErrors(page)),
})

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = []
  await page.exposeFunction('reportBlocked', (what: string) =>
    errors.push(`Blocked by CSP: ${what}`),
  )
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', ({ violatedDirective, blockedURI }) => {
      const { reportBlocked } = window as unknown as { reportBlocked: (what: string) => void }
      reportBlocked(`${violatedDirective} ${blockedURI}`)
    })
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

export { expect } from '@playwright/test'
