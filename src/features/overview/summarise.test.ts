import { rupees } from '@/domain/money.ts'
import { summarise } from './summarise.ts'

const period = { label: 'Q3 FY27', start: '2026-10-01', end: '2026-12-31', elapsedShare: 0.5 }
const department = {
  costCentreId: 'eng',
  budgetPaise: rupees(200_000),
  approvedPaise: rupees(150_000),
  pendingPaise: 0,
}

it('adds the departments together in one sentence', () => {
  expect(summarise({ period, departments: [department, department] })).toEqual({
    headline: '₹3 L of ₹4 L is approved. That is 75% of the budget.',
    pace: '50% of the quarter has passed.',
  })
})

it('says so when the quarter is over or there is no budget', () => {
  expect(
    summarise({ period: { ...period, elapsedShare: 1 }, departments: [department] }).pace,
  ).toBe('The quarter is over.')
  expect(summarise({ period, departments: [] }).headline).toBe('No budget is set for this quarter.')
})
