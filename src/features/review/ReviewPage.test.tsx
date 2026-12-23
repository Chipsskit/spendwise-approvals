import { screen, waitFor, within } from '@testing-library/react'
import { BERLIN_CLAIM, LUNCH_CLAIM, PHONES_CLAIM, renderApp } from '@/test/renderApp.tsx'

const queue = () => screen.findByRole('navigation', { name: 'Claims to review' })
const queueTitles = async () =>
  within(await queue())
    .getAllByRole('link')
    .map((link) => link.textContent)
const claimHeading = (name: string) => screen.findByRole('heading', { level: 2, name })

it('approves a claim, moves to the next one and reports the result', async () => {
  const { user, getUrl, db } = renderApp(`/review/${LUNCH_CLAIM}`)
  const before = (await queueTitles()).length

  await user.click(await screen.findByRole('button', { name: 'Approve' }))

  expect(await screen.findByText(`${LUNCH_CLAIM} approved`)).toBeVisible()
  expect(await queueTitles()).toHaveLength(before - 1)
  expect(getUrl()).not.toContain(LUNCH_CLAIM)
  expect(db.findClaim(LUNCH_CLAIM)?.status).toBe('approved')
})

it('sends a claim with a policy problem to finance instead of approving it outright', async () => {
  const { user, db } = renderApp(`/review/${BERLIN_CLAIM}`)
  expect(await screen.findByText(/No receipt/)).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Approve and send to finance' }))

  expect(await screen.findByText('It now needs a second approval from finance.')).toBeVisible()
  expect(db.findClaim(BERLIN_CLAIM)?.status).toBe('pending_finance')
})

it('removes the claim from the list before the server has answered', async () => {
  const { user, setScenario } = renderApp(`/review/${LUNCH_CLAIM}`)
  const approve = await screen.findByRole('button', { name: 'Approve' })
  setScenario('slow') // From here on, every answer takes 2.5 seconds.
  await user.click(approve)

  expect(within(await queue()).queryByText('Team lunch after the release')).not.toBeInTheDocument()
  expect(screen.queryByText(`${LUNCH_CLAIM} approved`)).not.toBeInTheDocument() // no answer yet
  expect(await screen.findByText(`${LUNCH_CLAIM} approved`, {}, { timeout: 4_000 })).toBeVisible()
})

describe('when a decision fails', () => {
  it('puts the claim back in its old place and says so', async () => {
    const { user, db } = renderApp(`/review/${PHONES_CLAIM}`, { scenario: 'write_errors' })
    const before = await queueTitles()

    await user.click(await screen.findByRole('button', { name: /^Approve/ }))

    expect(await screen.findByText(`${PHONES_CLAIM} was not approved`)).toBeVisible()
    await waitFor(async () => expect(await queueTitles()).toEqual(before))
    expect(db.findClaim(PHONES_CLAIM)?.status).toBe('pending_manager')
  })

  it('names the colleague who decided first and drops the stale claim', async () => {
    const { user, db } = renderApp(`/review/${LUNCH_CLAIM}`, { scenario: 'conflict' })
    await user.click(await screen.findByRole('button', { name: 'Approve' }))

    expect(await screen.findByText(/Meera Iyer acted on it first/)).toBeVisible()
    await waitFor(async () =>
      expect((await queueTitles()).join()).not.toContain('Team lunch after the release'),
    )
    expect(db.findClaim(LUNCH_CLAIM)?.history.at(-1)?.actorId).toBe('u-meera')
  })
})

describe('rejecting', () => {
  it('needs a reason, then shows it to the owner', async () => {
    const { user, db } = renderApp(`/review/${LUNCH_CLAIM}`)
    await user.click(await screen.findByRole('button', { name: 'Reject' }))
    const dialog = screen.getByRole('dialog', { name: 'Reject this claim' })

    await user.click(within(dialog).getByRole('button', { name: 'Reject claim' }))
    const reason = within(dialog).getByRole('textbox', { name: 'Why is it rejected?' })
    expect(reason).toBeInvalid()
    expect(reason).toHaveAccessibleDescription(/Write a reason first/)

    await user.type(reason, 'Paid on the company card.')
    await user.click(within(dialog).getByRole('button', { name: 'Reject claim' }))

    expect(await screen.findByText(`${LUNCH_CLAIM} rejected`)).toBeVisible()
    expect(db.findClaim(LUNCH_CLAIM)?.history.at(-1)).toMatchObject({
      action: 'reject',
      comment: 'Paid on the company card.',
    })
  })
})

describe('keyboard shortcuts', () => {
  it('moves with J and K, and approves with A', async () => {
    const { user, db } = renderApp(`/review/${BERLIN_CLAIM}`)
    await claimHeading('Testing conference, Berlin')

    await user.keyboard('j')
    expect(await claimHeading('Phones for device testing')).toHaveFocus()
    await user.keyboard('k')
    expect(await claimHeading('Testing conference, Berlin')).toHaveFocus()

    await user.keyboard('a')
    expect(await claimHeading('Phones for device testing')).toBeVisible()
    await waitFor(() => expect(db.findClaim(BERLIN_CLAIM)?.status).toBe('pending_finance'))
  })

  it('ignores letters typed into the reason box', async () => {
    const { user, db } = renderApp(`/review/${LUNCH_CLAIM}`)
    await screen.findByRole('button', { name: 'Approve' })
    await user.keyboard('r')
    await user.type(screen.getByRole('textbox'), 'jak')
    expect(screen.getByRole('textbox')).toHaveValue('jak')
    expect(db.findClaim(LUNCH_CLAIM)?.status).toBe('pending_manager')
  })

  it('leaves letters alone in the person list, where A means Ananya', async () => {
    const { user, db } = renderApp(`/review/${LUNCH_CLAIM}`)
    await screen.findByRole('button', { name: 'Approve' })
    screen.getByRole('combobox', { name: 'Viewing as' }).focus()
    await user.keyboard('a')
    expect(db.findClaim(LUNCH_CLAIM)?.status).toBe('pending_manager')
  })

  it('can be switched off', async () => {
    const { user, db } = renderApp(`/review/${LUNCH_CLAIM}`)
    await screen.findByRole('button', { name: 'Approve' })
    await user.keyboard('?')
    await user.click(screen.getByRole('checkbox', { name: 'Use these shortcuts' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))

    await user.keyboard('a')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeVisible()
    expect(db.findClaim(LUNCH_CLAIM)?.status).toBe('pending_manager')
  })
})

it('never carries a half-written rejection over to another claim', async () => {
  const { user, goBack } = renderApp(`/review/${BERLIN_CLAIM}`)
  await claimHeading('Testing conference, Berlin')
  await user.keyboard('j')
  await claimHeading('Phones for device testing')
  await user.keyboard('r')
  await user.type(screen.getByRole('textbox'), 'Too expensive')

  await goBack() // Both claims are cached, so React could reuse the same pane.

  expect(await claimHeading('Testing conference, Berlin')).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('explains why a claim cannot be decided', async () => {
  renderApp(`/review/${LUNCH_CLAIM}`, { as: 'finance' })
  expect(
    await screen.findByText('This claim is waiting for a manager of its cost centre.'),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
})

it('sends employees back to their own claims', async () => {
  const { getUrl } = renderApp('/review', { as: 'employee' })
  expect(await screen.findByRole('heading', { name: 'My claims' })).toBeVisible()
  expect(getUrl()).toBe('/claims')
})
