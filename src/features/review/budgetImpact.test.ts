import { formatShare, getBudgetImpact } from './budgetImpact.ts'

const budget = { costCentreId: 'x', budgetPaise: 1_000, approvedPaise: 900, pendingPaise: 50 }

it('shows the budget before and after a claim', () => {
  expect(getBudgetImpact(budget, 50)).toEqual({
    before: 0.9,
    after: 0.95,
    isOver: false,
    remainingPaise: 50,
  })
})

it('is over only past the limit, not at it', () => {
  expect(getBudgetImpact(budget, 100).isOver).toBe(false)
  expect(getBudgetImpact(budget, 101)).toMatchObject({ isOver: true, remainingPaise: -1 })
})

it('does not divide by zero when a cost centre has no budget', () => {
  expect(getBudgetImpact({ ...budget, budgetPaise: 0 }, 10)).toMatchObject({
    before: 0,
    after: 0,
    isOver: true,
  })
})

it.each([
  [0.941, '94%'],
  [1, '100%'],
  [1.0012, '100.1%'],
  [0.9961, '99.6%'],
  [1.2, '120%'],
])('formats %d as %s', (share, expected) => {
  expect(formatShare(share)).toBe(expected)
})
