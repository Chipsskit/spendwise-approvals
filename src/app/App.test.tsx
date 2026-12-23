import { screen, waitFor, within } from '@testing-library/react'
import { renderApp } from '@/test/renderApp.tsx'

const personSwitcher = () => screen.findByRole('combobox', { name: 'Viewing as' })

it('starts managers on the overview and employees on their claims', async () => {
  const { user, getUrl } = renderApp('/')
  expect(await screen.findByText(/of the budget\.$/)).toBeVisible()
  expect(getUrl()).toBe('/overview')

  await user.selectOptions(await personSwitcher(), 'u-ananya')
  expect(await screen.findByRole('heading', { name: 'My claims' })).toHaveFocus()
  expect(getUrl()).toBe('/claims')
  expect(screen.queryByRole('link', { name: /Review/ })).not.toBeInTheDocument()
})

it('forgets what the previous person could see', async () => {
  // Both people open the same address, so a cache that is not cleared would show Vikram's list to Ananya.
  const { user } = renderApp('/claims')
  expect(await screen.findByRole('link', { name: 'Testing conference, Berlin' })).toBeVisible()

  await user.selectOptions(await personSwitcher(), 'u-ananya')

  expect(await screen.findByRole('heading', { name: 'My claims' })).toBeVisible()
  expect(screen.queryByText('Testing conference, Berlin')).not.toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Frontend workshop, Pune' })).toBeVisible()
  expect(screen.queryByText('Testing conference, Berlin')).not.toBeInTheDocument()
})

it('names the page in the browser tab', async () => {
  const { user } = renderApp('/claims')
  await screen.findByText(/in total$/)
  expect(document.title).toBe('Claims | SpendWise')
  await user.click(screen.getByRole('link', { name: /^Review/ }))
  await waitFor(() => expect(document.title).toBe('Review | SpendWise'))
})

it('shows a helpful page for an unknown address', async () => {
  renderApp('/nothing-here')
  expect(await screen.findByText('There is nothing at this address')).toBeVisible()
})

describe('overview', () => {
  it('compares each team with its budget and links to its claims', async () => {
    renderApp('/overview')
    const table = await screen.findByRole('table', { name: /^Budget, approved/ })
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Platform', 'Mobile', 'Quality'])
    expect(within(table).getByRole('link', { name: 'Platform' })).toHaveAttribute(
      'href',
      '/claims?centre=eng-platform',
    )
  })

  it('switches quarter through the URL', async () => {
    const { user, getUrl } = renderApp('/overview')
    expect(await screen.findByText(/^Q3 FY27/)).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Last quarter' }))
    expect(await screen.findByText(/^Q2 FY27.*The quarter is over\.$/)).toBeVisible()
    expect(getUrl()).toBe('/overview?period=previous')
  })

  it('offers the chart as a table of links', async () => {
    const { user } = renderApp('/overview')
    await user.click(await screen.findByText('Show as a table'))
    const table = screen.getByRole('table', { name: /last 12 months/ })
    expect(within(table).getAllByRole('link')).toHaveLength(12)
    expect(within(table).getByRole('link', { name: 'Nov 26' })).toHaveAttribute(
      'href',
      '/claims?status=approved&month=2026-11',
    )
  })
})

describe('demo controls', () => {
  it('stay reachable when loading fails, so the visitor can undo the choice', async () => {
    const { user } = renderApp('/claims', { scenario: 'read_errors' })
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Break it' }))
    await user.click(screen.getByRole('radio', { name: /Slow network/ }))
    expect(localStorage.getItem('spendwise.scenario')).toBe('slow')
  })
})

it('switches theme and remembers it', async () => {
  const { user } = renderApp('/claims')
  await user.click(await screen.findByRole('button', { name: 'Use the dark theme' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('spendwise.theme')).toBe('dark')
  await user.click(screen.getByRole('button', { name: 'Use the light theme' }))
  expect(document.documentElement.dataset.theme).toBe('light')
})

it('shows the demo notice until it is dismissed', async () => {
  const { user } = renderApp('/claims')
  const notice = await screen.findByRole('region', { name: 'About this demo' })
  await user.click(within(notice).getByRole('button', { name: 'Dismiss' }))
  expect(notice).not.toBeInTheDocument()
  expect(localStorage.getItem('spendwise.notice')).toBe('closed')
})
