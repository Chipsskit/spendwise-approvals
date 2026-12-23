import { rupees } from '@/domain/money.ts'
import { exchangeRates } from '@/mocks/organisation.ts'
import { buildClaim, buildLodgingLine, buildMileageLine } from '@/test/builders.ts'
import {
  createClaimSchema,
  createEmptyLine,
  createLineSchema,
  toFormValues,
} from './claimFormSchema.ts'
import type { LineFormValues } from './claimFormSchema.ts'

const TODAY = '2026-12-15'
const schema = createLineSchema(exchangeRates, TODAY)

const line = (overrides: Partial<LineFormValues> = {}): LineFormValues => ({
  ...createEmptyLine('l1', '2026-12-10'),
  category: 'other',
  description: 'Cable',
  amount: '1,250.50',
  ...overrides,
})

/** Maps each failing field to its message. */
function errorsFor(values: LineFormValues): Record<string, string> {
  const result = schema.safeParse(values)
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), issue.message]))
}

it('turns text into numbers in the smallest unit', () => {
  expect(schema.parse(line())).toMatchObject({ amountMinor: 125_050, amountPaise: 125_050 })
  expect(schema.parse(line({ currency: 'USD', amount: '10' }))).toMatchObject({
    amountMinor: 1_000,
    amountPaise: rupees(875),
  })
})

it('keeps only the fields that belong to the category', () => {
  const parsed = schema.parse(
    line({ category: 'meals', attendees: '3', nights: '2', from: 'Pune' }),
  )
  expect(parsed).toHaveProperty('attendees', 3)
  expect(parsed).not.toHaveProperty('nights')
  expect(parsed).not.toHaveProperty('from')
})

it('works out the amount for own-vehicle travel from the distance', () => {
  expect(schema.parse(line({ category: 'mileage', distanceKm: '40', amount: '' }))).toMatchObject({
    amountPaise: rupees(480),
    currency: 'INR',
  })
})

describe('errors', () => {
  it('reports every problem at once, not one at a time', () => {
    const errors = errorsFor(createEmptyLine('l1'))
    expect(Object.keys(errors).toSorted()).toEqual(['amount', 'date', 'description', 'from', 'to'])
  })

  it.each([
    [{ amount: 'abc' }, 'amount', 'Enter an amount, like 1250.50.'],
    [{ amount: '0' }, 'amount', 'The amount cannot be zero.'],
    [{ amount: '10.50', currency: 'JPY' }, 'amount', 'JPY has no decimal places.'],
    [{ date: '2026-12-16' }, 'date', 'This date is in the future.'],
    [{ description: '   ' }, 'description', 'Say what this was for.'],
    [{ category: 'lodging', nights: '1.5' }, 'nights', 'Enter the number of nights.'],
    [{ category: 'meals', attendees: '0' }, 'attendees', 'Enter how many people ate.'],
  ] as const)('%o', (overrides, field, message) => {
    expect(errorsFor(line(overrides))).toEqual({ [field]: message })
  })
})

it('fills the form from a claim so that saving it unchanged gives the same claim', () => {
  const claim = buildClaim({
    lines: [
      buildLodgingLine({ currency: 'EUR', amountMinor: 38_700, amountPaise: 3_676_500, nights: 3 }),
      buildMileageLine({ amountMinor: rupees(1_200), amountPaise: rupees(1_200) }),
    ],
  })
  const payload = createClaimSchema(exchangeRates, TODAY).parse(toFormValues(claim))
  expect(payload.lines).toEqual(claim.lines)
})
