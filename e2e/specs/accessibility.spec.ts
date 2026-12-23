import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '../fixtures.ts'

/** Automated rules find only part of all accessibility problems. The keyboard tests cover some of the rest. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const SCREENS = [
  { name: 'overview', path: '/overview', ready: 'Budgets' },
  { name: 'claims', path: '/claims', ready: 'Claims' },
  { name: 'review', path: '/review/CLM-15001', ready: 'Testing conference, Berlin' },
  { name: 'claim', path: '/claims/CLM-15001', ready: 'Testing conference, Berlin' },
  { name: 'new claim', path: '/claims/new', ready: 'New claim' },
] as const

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })
    for (const screen of SCREENS) {
      test(`${screen.name} has no WCAG 2.2 AA violations`, async ({ page, openAs }) => {
        await openAs('Vikram', screen.path)
        await expect(page.getByRole('heading', { name: screen.ready }).first()).toBeVisible()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze()
        expect(
          violations.map(
            ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(' | ')}`,
          ),
        ).toEqual([])
      })
    }
  })
}

test('open dialogs, menus and form errors have no violations either', async ({ page, openAs }) => {
  const check = async () =>
    (await new AxeBuilder({ page }).withTags(WCAG_AA).analyze()).violations.map(({ id }) => id)

  await openAs('Vikram', '/claims')
  await page.getByRole('button', { name: /^Cost centre/ }).click()
  await page.keyboard.press('ArrowRight')
  expect(await check()).toEqual([])
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Break it' }).click()
  expect(await check()).toEqual([])
  await page.keyboard.press('Escape')

  await page.goto('/claims/new')
  await page.getByRole('button', { name: 'Submit claim' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await check()).toEqual([])
})

test('a dialog traps focus and gives it back', async ({ page, openAs, isMobile }) => {
  test.skip(isMobile, 'Keyboard behaviour is checked on desktop')
  await openAs('Vikram', '/claims')
  const opener = page.getByRole('button', { name: 'Break it' })
  await opener.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Break it on purpose' })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    const isInsidePage = await page.evaluate(() => {
      const active = document.activeElement
      return active !== null && active !== document.body && !active.closest('dialog')
    })
    expect(isInsidePage).toBe(false)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('the skip link is the first stop and leads to the content', async ({
  page,
  openAs,
  isMobile,
}) => {
  test.skip(isMobile, 'Keyboard behaviour is checked on desktop')
  await openAs('Vikram', '/claims')
  await expect(page.getByRole('heading', { name: 'Claims' })).toBeVisible()
  await page.keyboard.press('Tab')
  const skipLink = page.getByRole('link', { name: 'Skip to content' })
  await expect(skipLink).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.locator('main :focus')).toHaveCount(1)
})
