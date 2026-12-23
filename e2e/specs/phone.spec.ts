import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures.ts'

for (const path of [
  '/overview',
  '/claims',
  '/review',
  '/review/CLM-15001',
  '/claims/CLM-15001',
  '/claims/new',
]) {
  test(`${path} fits the screen without sideways scrolling`, async ({ page, openAs }) => {
    await openAs('Vikram', path)
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
    await page.waitForLoadState('networkidle')
    await expectToFit(page)
  })
}

// The header is fullest for a reviewer while "Break it" is on.
for (const width of [320, 360, 768, 820, 1024]) {
  test(`the header stays readable at ${width} pixels`, async ({ page, openAs }) => {
    await page.setViewportSize({ width, height: 900 })
    await openAs('Vikram', '/claims', 'conflict')
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached()

    const person = await page.getByLabel('Viewing as').boundingBox()
    expect(person?.width).toBeGreaterThanOrEqual(90)
    await expectToFit(page)
  })
}

test('the review list and the claim take turns on a small screen', async ({
  page,
  openAs,
  review,
}) => {
  await openAs('Vikram', '/review')
  await review.open('Team lunch after the release')
  await expect(review.queue).toBeHidden()

  await page.getByRole('link', { name: 'Back to the list' }).click()
  await expect(review.queue).toBeVisible()
})

/**
 * Compares with the size that was asked for. A phone browser zooms out until a page that is too wide
 * fits, and `window.innerWidth` grows with it, so that comparison can never fail.
 */
async function expectToFit(page: Page) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
}
