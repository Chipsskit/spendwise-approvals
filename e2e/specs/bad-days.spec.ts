import { expect, test } from '../fixtures.ts'

test('a refused approval comes back, with the reason', async ({ page, openAs, review }) => {
  await openAs('Vikram', '/review', 'write_errors')
  await review.open('Phones for device testing')
  await review.approveButton.click()
  await expect(page.getByText(/^CLM-\d+ was not approved$/)).toBeVisible()
  await expect(review.queueItem('Phones for device testing')).toBeVisible()
})

test('a slow network does not slow down the reviewer', async ({ page, openAs, review }) => {
  await openAs('Vikram', '/review')
  await review.open('Testing conference, Berlin')
  await page.getByRole('button', { name: 'Break it' }).click()
  await page.getByRole('radio', { name: /Slow network/ }).check()
  await page.getByRole('button', { name: 'Done' }).click()
  await review.approveButton.click()
  // The server needs 2.5 seconds. The claim must leave the list long before that.
  await expect(review.queueItem('Testing conference, Berlin')).toHaveCount(0, { timeout: 1_000 })
  await expect(page.getByText('It now needs a second approval from finance.')).toBeVisible()
})

test('a failed page offers another try, which works once the server is back', async ({
  page,
  openAs,
  claims,
}) => {
  await openAs('Vikram', '/claims', 'read_errors')
  await expect(page.getByRole('alert')).toContainText('The claims did not load')
  await page.evaluate(() => localStorage.setItem('spendwise.scenario', 'normal'))
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(claims.total).toBeVisible()
})

test('changes survive a reload, and a reset removes them', async ({ page, openAs, review }) => {
  await openAs('Vikram', '/review')
  await review.open('Team lunch after the release')
  await review.approveButton.click()
  await expect(page.getByText(/^CLM-\d+ approved$/)).toBeVisible()
  await page.goto('/review')
  await expect(review.queueItem('Testing conference, Berlin')).toBeVisible()
  await expect(review.queueItem('Team lunch after the release')).toHaveCount(0)

  await page.getByRole('button', { name: 'Break it' }).click()
  await page.getByRole('button', { name: 'Reset demo data' }).click()
  await page.getByRole('link', { name: /^Review \d+ waiting$/ }).click()
  await expect(review.queueItem('Team lunch after the release')).toBeVisible()
})

test('works in browsers without service workers, such as in-app browsers on iPhones', async ({
  page,
  openAs,
  claims,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'serviceWorker', { get: () => undefined })
  })
  await openAs('Vikram', '/claims')
  await expect(claims.total).toBeVisible()
})

test('works when the browser blocks storage', async ({ page, openAs, review }) => {
  await openAs('Vikram', '/review')
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true, // as it is in real browsers
      get: () => {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
  })
  await page.goto('/review')
  await review.open('Team lunch after the release')
  await review.approveButton.click()
  await expect(page.getByText(/^CLM-\d+ approved$/)).toBeVisible()
})

test('a normal visit leaves no errors in the console', async ({
  page,
  openAs,
  review,
  consoleErrors,
}) => {
  await openAs('Vikram', '/overview')
  await expect(page.getByRole('heading', { name: 'Budgets' })).toBeVisible()
  await page.getByRole('link', { name: 'Claims', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Claims' })).toBeVisible()
  await page.getByRole('link', { name: /^Review \d+ waiting$/ }).click()
  await review.open('Testing conference, Berlin')
  await page.getByRole('link', { name: 'New claim' }).click()
  await expect(page.getByRole('heading', { name: 'New claim' })).toBeVisible()
  expect(consoleErrors).toEqual([])
})
