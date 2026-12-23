import { z } from 'zod'
import { convertToPaise, CURRENCIES, parseAmount, toAmountInput } from '@/domain/money.ts'
import type { Currency, ExchangeRates } from '@/domain/money.ts'
import { POLICY } from '@/domain/policy.ts'
import { CATEGORIES, isoDateSchema, receiptSchema } from '@/domain/schemas.ts'
import type { Category, Claim, ClaimPayload, LineItem, Receipt } from '@/domain/schemas.ts'

/**
 * A form holds text, the API wants numbers. This schema validates the text and converts it in one step:
 * ClaimFormValues goes in, ClaimPayload comes out, and TypeScript knows both.
 */

export interface LineFormValues {
  id: string
  category: Category
  date: string
  description: string
  currency: Currency
  amount: string
  receipt: Receipt | null
  // Fields for one category each. They stay in the form when the category changes, so switching back
  // and forth does not lose what was typed. The schema keeps only the ones that apply.
  from: string
  to: string
  nights: string
  attendees: string
  distanceKm: string
  vendor: string
}

export interface ClaimFormValues {
  title: string
  purpose: string
  costCentreId: string
  lines: LineFormValues[]
}

const lineFormValuesSchema: z.ZodType<LineFormValues, LineFormValues> = z.object({
  id: z.string(),
  category: z.enum(CATEGORIES),
  date: z.string(),
  description: z.string(),
  currency: z.enum(CURRENCIES),
  amount: z.string(),
  receipt: receiptSchema.nullable(),
  from: z.string(),
  to: z.string(),
  nights: z.string(),
  attendees: z.string(),
  distanceKm: z.string(),
  vendor: z.string(),
})

const text = (message: string, max = 120) =>
  z.string().trim().min(1, message).max(max, `Use ${max} characters or fewer.`)

const wholeNumber = (message: string, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((value) => value >= 1 && value <= max, message)

const amountText = z
  .string()
  .refine((value) => /^[\d,]+(\.\d{1,2})?$/.test(value.trim()), 'Enter an amount, like 1250.50.')
  .refine((value) => Number(value.replaceAll(',', '')) !== 0, 'The amount cannot be zero.')

/** Depends on today's date and the exchange rates, so it is built by a function instead of a constant. */
export function createLineSchema(rates: ExchangeRates, today: string) {
  const base = {
    id: z.string(),
    date: isoDateSchema
      .or(z.literal(''))
      .refine((date) => date !== '', 'Choose a date.')
      .refine((date) => date <= today, 'This date is in the future.'),
    description: text('Say what this was for.'),
    receipt: receiptSchema.nullable(),
  }
  const paid = { ...base, currency: z.enum(CURRENCIES), amount: amountText }

  const byCategory = z
    .discriminatedUnion('category', [
      z.object({
        ...paid,
        category: z.literal('travel'),
        from: text('Where did you start?'),
        to: text('Where did you go?'),
      }),
      z.object({
        ...paid,
        category: z.literal('lodging'),
        nights: wholeNumber('Enter the number of nights.', 90),
      }),
      z.object({
        ...paid,
        category: z.literal('meals'),
        attendees: wholeNumber('Enter how many people ate.', 500),
      }),
      z.object({ ...paid, category: z.literal('software'), vendor: text('Who sold it?') }),
      z.object({ ...paid, category: z.literal('other') }),
      z.object({
        ...base,
        category: z.literal('mileage'),
        distanceKm: wholeNumber('Enter the distance in whole km.', 5_000),
      }),
    ])
    .transform((line, context): LineItem => {
      if (line.category === 'mileage') {
        const amountMinor = line.distanceKm * POLICY.mileageRatePerKmPaise
        return { ...line, currency: 'INR', amountMinor, amountPaise: amountMinor }
      }
      const { amount, ...rest } = line
      const amountMinor = parseAmount(amount, line.currency)
      if (amountMinor === null) {
        context.addIssue({
          code: 'custom',
          path: ['amount'],
          message: `${line.currency} has no decimal places.`,
        })
        return z.NEVER
      }
      return {
        ...rest,
        amountMinor,
        amountPaise: convertToPaise(amountMinor, line.currency, rates),
      }
    })

  // Every line in the form has every field, so its type is wider than any one category. The transform
  // changes nothing at runtime: it is where TypeScript proves the form always fits the strict schema.
  return lineFormValuesSchema
    .transform((values): z.input<typeof byCategory> => values)
    .pipe(byCategory)
}

export function createClaimSchema(
  rates: ExchangeRates,
  today: string,
): z.ZodType<ClaimPayload, ClaimFormValues> {
  return z.object({
    title: text('Give the claim a title.', 80),
    purpose: text('Say why the money was spent.', 400),
    costCentreId: z.string().min(1, 'Choose a cost centre.'),
    lines: z.array(createLineSchema(rates, today)).min(1, 'Add at least one expense.'),
  })
}

export function createEmptyLine(id: string, date = ''): LineFormValues {
  return {
    id,
    category: 'travel',
    date,
    description: '',
    currency: 'INR',
    amount: '',
    receipt: null,
    from: '',
    to: '',
    nights: '',
    attendees: '',
    distanceKm: '',
    vendor: '',
  }
}

/** Fills the form from a claim that was sent back for changes. */
export function toFormValues(claim: Claim): ClaimFormValues {
  return {
    title: claim.title,
    purpose: claim.purpose,
    costCentreId: claim.costCentreId,
    lines: claim.lines.map((line) => ({
      ...createEmptyLine(line.id, line.date),
      category: line.category,
      description: line.description,
      currency: line.currency,
      amount: toAmountInput(line.amountMinor, line.currency),
      receipt: line.receipt,
      ...(line.category === 'travel' && { from: line.from, to: line.to }),
      ...(line.category === 'lodging' && { nights: String(line.nights) }),
      ...(line.category === 'meals' && { attendees: String(line.attendees) }),
      ...(line.category === 'mileage' && { distanceKm: String(line.distanceKm) }),
      ...(line.category === 'software' && { vendor: line.vendor }),
    })),
  }
}

/** Checks a draft read from localStorage. It may be half finished, but it must have the right shape. */
export const claimDraftSchema: z.ZodType<ClaimFormValues> = z.object({
  title: z.string(),
  purpose: z.string(),
  costCentreId: z.string(),
  lines: z.array(lineFormValuesSchema).min(1),
})
