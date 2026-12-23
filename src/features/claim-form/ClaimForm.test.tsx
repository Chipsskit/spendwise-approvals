import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { renderApp, WORKSHOP_CLAIM } from '@/test/renderApp.tsx'

const field = (name: string) => screen.getByLabelText(name)
const submit = () => screen.getByRole('button', { name: /^(Submit|Resubmit) claim$/ })
const pdf = (name = 'cable.pdf', bytes = 10) =>
  new File(['x'.repeat(bytes)], name, { type: 'application/pdf' })

async function openForm() {
  const app = renderApp('/claims/new', { as: 'employee' })
  await screen.findByRole('heading', { name: 'New claim' })
  return app
}

async function fillCable(user: UserEvent, amount = '1,250.50') {
  await user.type(field('Title'), 'Cables')
  await user.type(field('Why was this needed?'), 'For the test bench')
  await user.selectOptions(field('Type'), 'other')
  await user.type(field('Date'), '2026-12-10')
  await user.type(field('What was it?'), 'HDMI cable')
  await user.type(field('Amount'), amount)
}

it('submits a complete claim and opens it', async () => {
  const { user, db, getUrl } = await openForm()
  await fillCable(user)
  await user.upload(field('Receipt'), pdf())
  await user.click(submit())

  expect(await screen.findByText(/^CLM-\d+ submitted$/)).toBeVisible()
  const id = getUrl().replace('/claims/', '')
  expect(db.findClaim(id)).toMatchObject({
    title: 'Cables',
    costCentreId: 'eng-tools',
    totalPaise: 125_050,
    lines: [{ category: 'other', amountMinor: 125_050, receipt: { name: 'cable.pdf' } }],
  })
})

it('reports every empty field and moves to the first one', async () => {
  const { user } = await openForm()
  await user.click(submit())

  expect(await screen.findByRole('alert')).toHaveTextContent('7 fields need another look.')
  expect(field('Title')).toHaveFocus()
  expect(field('Title')).toHaveAccessibleDescription('Give the claim a title.')
})

it('asks for different details for each type of expense', async () => {
  const { user } = await openForm()
  expect(field('From')).toBeVisible()

  await user.selectOptions(field('Type'), 'lodging')
  expect(screen.queryByLabelText('From')).not.toBeInTheDocument()
  expect(field('Nights')).toBeVisible()

  await user.selectOptions(field('Type'), 'mileage')
  expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument()
  expect(field('Distance in km')).toHaveAccessibleDescription('Paid at ₹12 per km.')
})

it('checks the policy while the claim is being written', async () => {
  const { user } = await openForm()
  await fillCable(user, '60000')
  const summary = screen.getByRole('complementary', { name: 'Summary' })

  expect(await within(summary).findByText('₹60,000.00')).toBeVisible()
  expect(within(summary).getByText(/No receipt/)).toBeVisible()
  expect(within(summary).getByText('Your manager, then finance.')).toBeVisible()

  await user.upload(field('Receipt'), pdf())
  await waitFor(() => expect(within(summary).queryByText(/No receipt/)).not.toBeInTheDocument())
})

it('refuses a receipt that is too large or not a document', async () => {
  const { user } = await openForm()
  await user.upload(field('Receipt'), pdf('scan.pdf', 5 * 1024 * 1024 + 1))
  expect(screen.getByRole('alert')).toHaveTextContent('over 5 MB')
  await user.upload(field('Receipt'), pdf('small.pdf'))
  expect(screen.getByText('small.pdf')).toBeVisible()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('adds and removes expenses without losing focus', async () => {
  const { user } = await openForm()
  await user.click(screen.getByRole('button', { name: 'Add another expense' }))
  const second = screen.getByRole('group', { name: 'Expense 2' })
  await waitFor(() => expect(within(second).getByLabelText('Type')).toHaveFocus())

  await user.click(within(second).getByRole('button', { name: 'Remove expense 2' }))
  expect(screen.queryByRole('group', { name: 'Expense 2' })).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Expenses' })).toHaveFocus()
})

describe('when the server refuses', () => {
  it('keeps everything that was typed', async () => {
    const { user, setScenario } = await openForm()
    await fillCable(user)
    setScenario('write_errors')
    await user.click(submit())

    expect(await screen.findByText(/Nothing was changed. Your claim is still here./)).toBeVisible()
    expect(field('What was it?')).toHaveValue('HDMI cable')

    setScenario('normal')
    await user.click(submit())
    expect(await screen.findByText(/^CLM-\d+ submitted$/)).toBeVisible()
  })

  it('shows a server-side field error on the field itself', async () => {
    const { user } = await openForm()
    await fillCable(user)
    vi.setSystemTime(new Date('2026-12-01T10:00:00+05:30')) // The server's clock is behind the browser's.
    await user.click(submit())

    await waitFor(() =>
      expect(field('Date')).toHaveAccessibleDescription('This date is in the future.'),
    )
    expect(field('Date')).toHaveFocus()
  })
})

describe('drafts', () => {
  const DRAFT_KEY = 'spendwise.draft.u-ananya.new'

  it('saves while typing and forgets the draft once it is submitted', async () => {
    const { user } = await openForm()
    await fillCable(user)
    expect(await screen.findByText(/^Draft saved in this browser at/)).toBeVisible()
    expect(localStorage.getItem(DRAFT_KEY)).toContain('HDMI cable')

    await user.click(submit())
    await screen.findByText(/^CLM-\d+ submitted$/)
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
  })

  it('brings an unfinished claim back, and can start again', async () => {
    const line = {
      id: 'l1',
      category: 'other',
      date: '',
      description: 'Mouse',
      currency: 'INR',
      amount: '',
      receipt: null,
    }
    const unused = { from: '', to: '', nights: '', attendees: '', distanceKm: '', vendor: '' }
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        title: 'Half done',
        purpose: '',
        costCentreId: 'eng-tools',
        lines: [{ ...line, ...unused }],
      }),
    )
    const { user } = await openForm()
    expect(field('Title')).toHaveValue('Half done')
    expect(field('What was it?')).toHaveValue('Mouse')

    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(field('Title')).toHaveValue('')
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
  })

  it('ignores a draft it cannot read', async () => {
    localStorage.setItem(DRAFT_KEY, '{"title": 5}')
    await openForm()
    expect(field('Title')).toHaveValue('')
  })
})

describe('correcting a claim that was sent back', () => {
  it('shows what to change, then returns it to the manager', async () => {
    const { user, db } = renderApp(`/claims/${WORKSHOP_CLAIM}/edit`, { as: 'employee' })
    expect(await screen.findByText('Please attach the missing receipt.')).toBeVisible()
    expect(field('Title')).toHaveValue('Frontend workshop, Pune')

    const hotel = screen.getByRole('group', { name: 'Expense 2' })
    expect(within(hotel).getByLabelText('Amount')).toHaveValue('9400.00')
    await user.upload(within(hotel).getByLabelText('Receipt'), pdf('hotel.pdf'))
    await user.click(submit())

    expect(await screen.findByText(`${WORKSHOP_CLAIM} resubmitted`)).toBeVisible()
    expect(db.findClaim(WORKSHOP_CLAIM)).toMatchObject({ status: 'pending_manager', findings: [] })
  })

  it('does not open for a claim that is not waiting for changes', async () => {
    renderApp('/claims/CLM-10065/edit', { as: 'employee' })
    expect(await screen.findByText('This claim cannot be edited')).toBeVisible()
  })
})
