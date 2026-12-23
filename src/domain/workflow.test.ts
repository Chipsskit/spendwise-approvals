import { buildClaim, employee, finance, manager } from '@/test/builders.ts'
import { rupees } from './money.ts'
import { CLAIM_STATUSES } from './schemas.ts'
import type { ClaimAction, ClaimStatus } from './schemas.ts'
import { checkPermission, getAvailableActions, getNextStatus, needsComment } from './workflow.ts'

const engineering = new Set(['eng-platform', 'eng-mobile'])

describe('getNextStatus', () => {
  it('sends a clean, small claim straight to approved', () => {
    expect(getNextStatus(buildClaim(), 'approve')).toBe('approved')
  })

  it('sends a large claim to finance after the manager', () => {
    const claim = buildClaim({ totalPaise: rupees(80_000) })
    expect(getNextStatus(claim, 'approve')).toBe('pending_finance')
    expect(getNextStatus({ ...claim, status: 'pending_finance' }, 'approve')).toBe('approved')
  })

  it('returns a corrected claim to the manager', () => {
    expect(getNextStatus(buildClaim({ status: 'changes_requested' }), 'resubmit')).toBe(
      'pending_manager',
    )
  })

  it('allows nothing once a claim is finished', () => {
    const finished: ClaimStatus[] = ['approved', 'rejected', 'withdrawn']
    const actions: ClaimAction[] = ['approve', 'reject', 'request_changes', 'resubmit', 'withdraw']
    for (const status of finished) {
      for (const action of actions) expect(getNextStatus(buildClaim({ status }), action)).toBeNull()
    }
  })
})

describe('checkPermission', () => {
  it('lets a manager decide claims from their own cost centres only', () => {
    expect(checkPermission(manager, 'approve', buildClaim(), engineering)).toEqual({
      allowed: true,
    })
    expect(
      checkPermission(manager, 'approve', buildClaim({ costCentreId: 'sales-india' }), engineering),
    ).toMatchObject({
      allowed: false,
    })
  })

  it('stops anyone from approving their own claim', () => {
    const own = buildClaim({ submitterId: manager.id })
    expect(checkPermission(manager, 'approve', own, engineering)).toEqual({
      allowed: false,
      reason: 'You cannot review your own claim.',
    })
  })

  it('keeps managers out of the finance step, and finance out of the manager step', () => {
    const withFinance = buildClaim({ status: 'pending_finance' })
    expect(checkPermission(manager, 'approve', withFinance, engineering).allowed).toBe(false)
    expect(checkPermission(finance, 'approve', withFinance, new Set()).allowed).toBe(true)
    expect(checkPermission(finance, 'approve', buildClaim(), new Set()).allowed).toBe(false)
  })

  it('lets only the owner withdraw or resubmit', () => {
    expect(checkPermission(employee, 'withdraw', buildClaim(), new Set()).allowed).toBe(true)
    expect(checkPermission(manager, 'withdraw', buildClaim(), engineering).allowed).toBe(false)
  })
})

describe('getAvailableActions', () => {
  it.each([
    [
      'manager on a new claim',
      manager,
      'pending_manager',
      ['approve', 'request_changes', 'reject'],
    ],
    ['owner on a new claim', employee, 'pending_manager', ['withdraw']],
    ['owner after changes were requested', employee, 'changes_requested', ['resubmit', 'withdraw']],
    [
      'finance on a claim with finance',
      finance,
      'pending_finance',
      ['approve', 'request_changes', 'reject'],
    ],
  ] as const)('%s', (_name, actor, status, expected) => {
    expect(getAvailableActions(actor, buildClaim({ status }), engineering)).toEqual(expected)
  })

  it('offers nobody anything on a finished claim', () => {
    for (const actor of [employee, manager, finance]) {
      expect(getAvailableActions(actor, buildClaim({ status: 'approved' }), engineering)).toEqual(
        [],
      )
    }
  })
})

it('has a rule for every status', () => {
  for (const status of CLAIM_STATUSES)
    expect(() => getNextStatus(buildClaim({ status }), 'approve')).not.toThrow()
})

it('asks for a reason only when the owner has to act on it', () => {
  expect(needsComment('reject')).toBe(true)
  expect(needsComment('request_changes')).toBe(true)
  expect(needsComment('approve')).toBe(false)
})
