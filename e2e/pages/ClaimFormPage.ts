import type { Locator, Page } from '@playwright/test'

export class ClaimFormPage {
  readonly submitButton: Locator
  readonly summary: Locator

  private readonly page: Page

  constructor(page: Page) {
    this.page = page
    this.submitButton = page.getByRole('button', { name: /^(Submit|Resubmit) claim$/ })
    this.summary = page.getByRole('complementary', { name: 'Summary' })
  }

  expense(number: number): Locator {
    return this.page.getByRole('group', { name: `Expense ${number}` })
  }

  async describe(title: string, reason: string) {
    await this.page.getByLabel('Title').fill(title)
    await this.page.getByLabel('Why was this needed?').fill(reason)
  }

  async fillMeal(
    number: number,
    meal: { description: string; date: string; people: string; amount: string },
  ) {
    const expense = this.expense(number)
    await expense.getByLabel('Type').selectOption('Meals')
    await expense.getByLabel('Date').fill(meal.date)
    await expense.getByLabel('What was it?').fill(meal.description)
    await expense.getByLabel('People').fill(meal.people)
    await expense.getByLabel('Amount').fill(meal.amount)
  }

  async attachReceipt(number: number, name: string) {
    await this.expense(number)
      .getByLabel('Receipt')
      .setInputFiles({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 demo') })
  }
}
