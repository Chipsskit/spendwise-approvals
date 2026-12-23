import { DEFAULT_FILTERS, hasActiveFilters, parseFilters, toSearchParams } from './claimFilters.ts'

const parse = (query: string) => parseFilters(new URLSearchParams(query))

it('reads an empty address as the default filters', () => {
  expect(parse('')).toEqual(DEFAULT_FILTERS)
  expect(toSearchParams(DEFAULT_FILTERS).toString()).toBe('')
})

it('survives a round trip through the URL', () => {
  const filters = {
    search: 'pune & co',
    statuses: ['approved', 'rejected'],
    costCentreIds: ['eng', 'sales-india'],
    flaggedOnly: true,
    month: '2026-11',
    sort: 'totalPaise',
    direction: 'asc',
  } as const
  expect(parseFilters(toSearchParams(filters))).toEqual(filters)
})

it.each(['status=nonsense', 'month=2026-13', 'sort=password', 'dir=sideways', 'flagged=yes'])(
  'falls back to the default for "%s"',
  (query) => {
    expect(parse(query)).toEqual(DEFAULT_FILTERS)
  },
)

it('does not count sorting as a filter', () => {
  expect(hasActiveFilters(parse('sort=totalPaise&dir=asc'))).toBe(false)
  expect(hasActiveFilters(parse('flagged=1'))).toBe(true)
})
