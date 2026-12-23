import type { Locator, Page } from '@playwright/test'

export class ReviewPage {
  readonly queue: Locator
  readonly approveButton: Locator

  private readonly page: Page

  constructor(page: Page) {
    this.page = page
    this.queue = page.getByRole('navigation', { name: 'Claims to review' })
    this.approveButton = page.getByRole('button', { name: /^Approve/ })
  }

  queueItem(title: string): Locator {
    return this.queue.getByRole('link', { name: new RegExp(title) })
  }

  heading(title: string): Locator {
    return this.page.getByRole('heading', { level: 2, name: title })
  }

  async open(title: string) {
    await this.queueItem(title).click()
    await this.heading(title).waitFor()
  }

  async sendBack(reason: string) {
    await this.page.getByRole('button', { name: 'Request changes' }).click()
    await this.page.getByRole('textbox', { name: 'What needs to change?' }).fill(reason)
    await this.page.getByRole('button', { name: 'Send request' }).click()
  }
}
