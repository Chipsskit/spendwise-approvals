import {
  daysBetween,
  getElapsedShare,
  getFiscalQuarter,
  getPreviousFiscalQuarter,
  toIsoDate,
} from './dates.ts'

const day = (iso: string) => new Date(`${iso}T09:00`)

describe('getFiscalQuarter', () => {
  it.each([
    ['2026-04-01', 'Q1 FY27', '2026-04-01', '2026-06-30'],
    ['2026-12-23', 'Q3 FY27', '2026-10-01', '2026-12-31'],
    ['2027-01-01', 'Q4 FY27', '2027-01-01', '2027-03-31'],
    ['2027-03-31', 'Q4 FY27', '2027-01-01', '2027-03-31'],
  ])('%s falls in %s', (date, label, start, end) => {
    expect(getFiscalQuarter(day(date))).toEqual({ label, start, end })
  })

  it('steps back across the financial year', () => {
    expect(getPreviousFiscalQuarter(day('2026-05-10')).label).toBe('Q4 FY26')
  })
})

it('counts days across months and leap years', () => {
  expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
  expect(daysBetween('2026-12-10', '2026-12-01')).toBe(-9)
})

it('keeps the local calendar day when formatting a date', () => {
  expect(toIsoDate(new Date(2026, 11, 23, 0, 30))).toBe('2026-12-23')
})

it('clamps the elapsed share between 0 and 1', () => {
  const quarter = getFiscalQuarter(day('2026-12-23'))
  expect(getElapsedShare(quarter, '2026-12-23')).toBeCloseTo(84 / 92)
  expect(getElapsedShare(quarter, '2026-09-01')).toBe(0)
  expect(getElapsedShare(quarter, '2027-02-01')).toBe(1)
})
