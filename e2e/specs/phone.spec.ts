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
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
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
