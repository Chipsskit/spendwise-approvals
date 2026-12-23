import {
  buildLodgingLine,
  buildMealLine,
  buildMileageLine,
  buildOtherLine,
} from '@/test/builders.ts'
import { rupees } from './money.ts'
import { checkPolicy, getTotalPaise, needsFinanceApproval } from './policy.ts'
import type { LineItem } from './schemas.ts'

const check = (lines: LineItem[], extra = {}) =>
  checkPolicy({ lines, submittedOn: '2026-12-15', ...extra })
const ruleIds = (lines: LineItem[], extra = {}) =>
  check(lines, extra).map((finding) => finding.ruleId)

it('accepts a claim that follows the policy', () => {
  expect(check([buildOtherLine(), buildMealLine({ amountPaise: rupees(1_200) })])).toEqual([])
})

describe('receipts', () => {
  it('needs one from exactly ₹500', () => {
    expect(ruleIds([buildOtherLine({ receipt: null, amountPaise: rupees(500) })])).toEqual([
      'missing-receipt',
    ])
    expect(ruleIds([buildOtherLine({ receipt: null, amountPaise: rupees(500) - 1 })])).toEqual([])
  })

  it('never needs one for own-vehicle travel', () => {
    expect(ruleIds([buildMileageLine({ amountPaise: rupees(4_000) })])).toEqual([])
  })
})

it('checks meals per person, not per bill', () => {
  expect(ruleIds([buildMealLine({ amountPaise: rupees(6_000), attendees: 4 })])).toEqual([])
  expect(ruleIds([buildMealLine({ amountPaise: rupees(6_004), attendees: 4 })])).toEqual([
    'meal-over-cap',
  ])
})

it('checks lodging per night', () => {
  expect(ruleIds([buildLodgingLine({ amountPaise: rupees(16_000), nights: 2 })])).toEqual([])
  expect(ruleIds([buildLodgingLine({ amountPaise: rupees(16_000), nights: 1 })])).toEqual([
    'lodging-over-cap',
  ])
})

it('flags expenses older than 60 days', () => {
  expect(ruleIds([buildOtherLine({ date: '2026-10-16' })])).toEqual([]) // day 60
  expect(ruleIds([buildOtherLine({ date: '2026-10-15' })])).toEqual(['too-old']) // day 61
})

describe('duplicates', () => {
  it('flags the second of two matching lines, not the first', () => {
    const first = buildOtherLine()
    const second = buildOtherLine()
    const [finding, ...rest] = check([first, second])
    expect(rest).toEqual([])
    expect(finding).toMatchObject({ ruleId: 'possible-duplicate', lineId: second.id })
  })

  it('names the earlier claim when the match is in another claim', () => {
    const line = buildOtherLine()
    const previousLines = [
      {
        claimId: 'CLM-99',
        date: line.date,
        category: line.category,
        amountPaise: line.amountPaise,
      },
    ]
    expect(check([line], { previousLines })[0]?.message).toContain('CLM-99')
  })

  it('ignores empty lines while the form is being filled in', () => {
    expect(
      ruleIds([buildOtherLine({ amountPaise: 0 }), buildOtherLine({ amountPaise: 0 })]),
    ).toEqual([])
  })
})

describe('needsFinanceApproval', () => {
  const warning = { ruleId: 'x', severity: 'warning', lineId: null, message: '' } as const
  const violation = { ...warning, severity: 'violation' } as const

  it.each([
    ['a small clean claim', rupees(49_999), [], false],
    ['a claim of exactly ₹50,000', rupees(50_000), [], true],
    ['a warning on its own', rupees(100), [warning], false],
    ['any violation', rupees(100), [violation], true],
  ])('%s', (_name, totalPaise, findings, expected) => {
    expect(needsFinanceApproval({ totalPaise, findings })).toBe(expected)
  })
})

it('adds up lines', () => {
  expect(getTotalPaise([])).toBe(0)
  expect(
    getTotalPaise([buildOtherLine({ amountPaise: 10 }), buildOtherLine({ amountPaise: 20 })]),
  ).toBe(30)
})
