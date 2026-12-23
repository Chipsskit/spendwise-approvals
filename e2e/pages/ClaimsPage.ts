import type { Locator, Page } from '@playwright/test'

export class ClaimsPage {
  readonly search: Locator
  readonly total: Locator
  readonly table: Locator

  private readonly page: Page

  constructor(page: Page) {
    this.page = page
    this.search = page.getByRole('searchbox', { name: 'Search' })
    this.total = page.getByText(/in total$/)
    this.table = page.getByRole('table')
  }

  claim(title: string): Locator {
    return this.page.getByRole('link', { name: title, exact: true })
  }

  async toggleStatus(status: string) {
    await this.page.getByRole('button', { name: status, exact: true }).click()
  }

  async chooseCostCentre(name: string) {
    await this.page.getByRole('button', { name: /^Cost centre/ }).click()
    await this.page.getByRole('treeitem', { name }).click()
    await this.page.keyboard.press('Escape')
  }
}
