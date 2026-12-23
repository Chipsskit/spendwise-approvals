import { createBdd } from 'playwright-bdd'
import { expect, test } from '../fixtures.ts'
import type { Person } from '../fixtures.ts'

const { Given, When, Then } = createBdd(test)

Given('a colleague acts on every claim just before Vikram does', async ({ openAs }) => {
  await openAs('Vikram', '/review', 'conflict')
})

Given('Vikram is reviewing {string}', async ({ page, openAs, review }, title: string) => {
  if (page.url() === 'about:blank') await openAs('Vikram', '/review')
  await review.open(title)
})

Given(
  'Ananya is writing a new claim called {string}',
  async ({ openAs, claimForm }, title: string) => {
    await openAs('Ananya', '/claims/new')
    await claimForm.describe(title, 'Agreed with the team')
  },
)

Given(
  'Ananya is editing {string}, which was sent back',
  async ({ page, openAs, claims }, title: string) => {
    await openAs('Ananya', '/claims?status=changes_requested')
    await claims.claim(title).click()
    await page.getByRole('link', { name: 'Edit and resubmit' }).click()
  },
)

When('he approves it', async ({ review }) => {
  await review.approveButton.click()
})

When('he presses {string}', async ({ page }, key: string) => {
  await page.keyboard.press(key)
})

When(/^(Vikram|Farah) opens (?:his|her) review list$/, async ({ page }, person: Person) => {
  await page.getByRole('combobox', { name: 'Viewing as' }).selectOption({ label: LABELS[person] })
  await page.getByRole('link', { name: /^Review \d+ waiting$/ }).click()
})

When(
  /^she adds a meal for (\d+) people that cost "(.+)" (with|without) a receipt$/,
  async ({ claimForm }, people: number, amount: string, receipt: string) => {
    await claimForm.fillMeal(1, {
      description: 'Lunch',
      date: '2026-12-14',
      people: String(people),
      amount,
    })
    if (receipt === 'with') await claimForm.attachReceipt(1, 'lunch.pdf')
  },
)

When('she attaches a receipt to expense {int}', async ({ claimForm }, number: number) => {
  await claimForm.attachReceipt(number, 'hotel.pdf')
})

When('she submits the claim', async ({ claimForm }) => {
  await claimForm.submitButton.click()
})

When('her draft is saved and she reloads the page', async ({ page }) => {
  await expect(page.getByText(/^Draft saved in this browser at/)).toBeVisible()
  await page.reload()
})

Then('he/she is told the claim was {string}', async ({ page }, outcome: string) => {
  await expect(page.getByText(new RegExp(`^CLM-\\d+ ${outcome}$`))).toBeVisible()
})

Then('he/she is told {string}', async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: true })).toBeVisible()
})

Then('he sees the problem {string}', async ({ page }, text: string) => {
  await expect(page.getByRole('listitem').filter({ hasText: text })).toBeVisible()
})

Then('{string} is on screen', async ({ review }, title: string) => {
  await expect(review.heading(title)).toBeVisible()
})

Then('{string} is waiting for him/her', async ({ review }, title: string) => {
  await expect(review.queueItem(title)).toBeVisible()
})

Then('{string} is no longer waiting for him', async ({ review }, title: string) => {
  await expect(review.queueItem(title)).toHaveCount(0)
})

Then('the total is {string} and no problems are found', async ({ claimForm }, total: string) => {
  await expect(claimForm.summary).toContainText(total)
  await expect(claimForm.summary).toContainText('No problems found.')
})

Then('the form warns {string}', async ({ claimForm }, warning: string) => {
  await expect(claimForm.summary).toContainText(warning)
})

Then('the title is still {string}', async ({ page }, title: string) => {
  await expect(page.getByLabel('Title')).toHaveValue(title)
})

const LABELS: Record<Person, string> = {
  Ananya: 'Ananya Rao, employee',
  Vikram: 'Vikram Menon, manager',
  Farah: 'Farah Qureshi, finance',
}
