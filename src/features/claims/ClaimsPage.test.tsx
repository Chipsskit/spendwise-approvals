import { screen, waitFor, within } from '@testing-library/react'
import { BERLIN_CLAIM, LUNCH_CLAIM, renderApp, WORKSHOP_CLAIM } from '@/test/renderApp.tsx'

const summary = () => screen.findByText(/in total$/)

it('puts a search in the URL and shows what matches', async () => {
  const { user, getUrl } = renderApp('/claims')
  await summary()
  await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'berlin')

  expect(await screen.findByText('1 claim, ₹88,350.00 in total')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Testing conference, Berlin' })).toBeVisible()
  expect(getUrl()).toBe('/claims?q=berlin')
})

it('restores every filter from a shared link', async () => {
  renderApp('/claims?q=lunch&status=pending_manager&centre=eng-cloud')
  expect(await screen.findByRole('link', { name: 'Team lunch after the release' })).toBeVisible()
  expect(screen.getByRole('searchbox')).toHaveValue('lunch')
  expect(screen.getByRole('button', { name: 'With manager' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(screen.getByRole('button', { name: 'Cost centre Cloud' })).toBeVisible()
})

it('clears the filters, including the search box', async () => {
  const { user, getUrl } = renderApp('/claims?q=zzz&flagged=1')
  expect(await screen.findByText('No claims match these filters')).toBeVisible()

  await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement)

  await summary()
  expect(screen.getByRole('searchbox')).toHaveValue('')
  await waitFor(() => expect(getUrl()).toBe('/claims'))
})

it('sorts by amount and tells assistive technology', async () => {
  const { user, getUrl } = renderApp('/claims')
  await summary()
  const header = screen.getByRole('columnheader', { name: /Amount/ })
  expect(header).not.toHaveAttribute('aria-sort')

  await user.click(within(header).getByRole('button'))
  await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'descending'))
  expect(getUrl()).toBe('/claims?sort=totalPaise')

  await user.click(within(header).getByRole('button'))
  await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'ascending'))
})

it('draws only the rows near the screen but reports the full count', async () => {
  renderApp('/claims', { as: 'finance' })
  await summary()
  const table = screen.getByRole('table')
  const total = Number(table.getAttribute('aria-rowcount')) - 1
  expect(total).toBe(65)
  expect(within(table).getAllByRole('link').length).toBeLessThan(total)
})

it('offers another try when loading fails', async () => {
  const { user, setScenario } = renderApp('/claims', { scenario: 'read_errors' })
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('The claims did not load')

  setScenario('normal')
  await user.click(within(alert).getByRole('button', { name: 'Try again' }))
  expect(await summary()).toBeVisible()
})

describe('one claim', () => {
  it('shows its lines, problems and history', async () => {
    renderApp(`/claims/${BERLIN_CLAIM}`)
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Testing conference, Berlin' }),
    ).toBeVisible()
    expect(screen.getByText('Lodging, 3 nights')).toBeVisible()
    expect(screen.getByText('€387.00')).toBeVisible()
    expect(screen.getByText(/₹12,255 per night/)).toBeVisible()
    expect(screen.getByText(/submitted the claim/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Review this claim' })).toHaveAttribute(
      'href',
      `/review/${BERLIN_CLAIM}`,
    )
  })

  it('does not reveal a claim that belongs to someone else', async () => {
    renderApp(`/claims/${LUNCH_CLAIM}`, { as: 'employee' })
    expect(await screen.findByText('You cannot open this claim')).toBeVisible()
  })

  it('withdraws after a confirmation', async () => {
    const { user, db } = renderApp(`/claims/${WORKSHOP_CLAIM}`, { as: 'employee' })
    await user.click(await screen.findByRole('button', { name: 'Withdraw' }))
    await user.click(screen.getByRole('button', { name: 'Keep it' }))
    expect(db.findClaim(WORKSHOP_CLAIM)?.status).toBe('changes_requested')

    await user.click(screen.getByRole('button', { name: 'Withdraw' }))
    await user.click(screen.getByRole('button', { name: 'Withdraw claim' }))
    expect(await screen.findByText(`${WORKSHOP_CLAIM} withdrawn`)).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Edit and resubmit' })).not.toBeInTheDocument(),
    )
  })
})
