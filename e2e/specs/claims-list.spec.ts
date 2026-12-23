import { expect, test } from '../fixtures.ts'

test('filters combine, live in the URL and survive a reload', async ({ page, openAs, claims }) => {
  await openAs('Farah', '/claims')
  await expect(claims.total).toContainText('5,005 claims')

  await claims.chooseCostCentre('Marketing')
  await claims.toggleStatus('Approved')
  await claims.search.fill('pune')
  await expect(page).toHaveURL('/claims?q=pune&status=approved&centre=marketing')

  await page.reload()
  await expect(claims.search).toHaveValue('pune')
  await expect(page.getByRole('button', { name: 'Approved' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Cost centre Marketing' })).toBeVisible()
  await expect(claims.table.getByRole('row').nth(1)).toContainText('Pune')
})

test('5,005 claims keep the page small, from the first row to the last', async ({
  page,
  openAs,
  claims,
}) => {
  await openAs('Farah', '/claims?dir=asc')
  await expect(claims.table).toHaveAttribute('aria-rowcount', '5006')

  const rows = claims.table.locator('tbody tr[aria-rowindex]')
  expect(await rows.count()).toBeLessThan(40)

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(claims.table.locator('tr[aria-rowindex="5006"]')).toBeVisible()
  expect(await rows.count()).toBeLessThan(40)
})

test('going back from a claim returns to the same place in the list', async ({
  page,
  openAs,
  claims,
}) => {
  await openAs('Farah', '/claims')
  await expect(claims.total).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 20_000))
  const row = claims.table.locator('tr[aria-rowindex="340"]').getByRole('link')
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()

  await page.goBack()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(19_000)
})

test('a month in the chart opens the claims of that month', async ({ page, openAs, claims }) => {
  await openAs('Vikram', '/overview')
  await page.locator('.recharts-bar-rectangle').nth(10).click()
  await expect(page).toHaveURL('/claims?status=approved&month=2026-11')
  await expect(page.getByRole('button', { name: /Submitted in Nov 26/ })).toBeVisible()
  await expect(claims.total).toBeVisible()
})
