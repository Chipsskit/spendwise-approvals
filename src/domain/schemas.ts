import { z } from 'zod'
import { CURRENCIES } from './money.ts'

/**
 * The shape of every value that crosses the network. Each TypeScript type below is inferred from its
 * schema, so the compile-time type and the runtime check can never disagree.
 */

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const roleSchema = z.enum(['employee', 'manager', 'finance'])
export type Role = z.infer<typeof roleSchema>

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: roleSchema,
  costCentreId: z.string(),
})
export type User = z.infer<typeof userSchema>

export const costCentreSchema = z.object({
  id: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  /** Budget for one quarter. Only the lowest level holds one; a parent's budget is the sum below it. */
  quarterlyBudgetPaise: z.number().int(),
})
export type CostCentre = z.infer<typeof costCentreSchema>

export const CATEGORIES = ['travel', 'lodging', 'meals', 'mileage', 'software', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export const receiptSchema = z.object({ name: z.string(), sizeBytes: z.number().int() })
export type Receipt = z.infer<typeof receiptSchema>

const lineBase = z.object({
  id: z.string(),
  date: isoDateSchema,
  description: z.string(),
  currency: z.enum(CURRENCIES),
  /** What was paid, in the smallest unit of `currency`. */
  amountMinor: z.number().int().nonnegative(),
  /** The same amount converted to paise when the claim was submitted. */
  amountPaise: z.number().int().nonnegative(),
  receipt: receiptSchema.nullable(),
})

/** A discriminated union: `category` decides which extra fields exist on a line. */
export const lineItemSchema = z.discriminatedUnion('category', [
  lineBase.extend({ category: z.literal('travel'), from: z.string(), to: z.string() }),
  lineBase.extend({ category: z.literal('lodging'), nights: z.number().int().positive() }),
  lineBase.extend({ category: z.literal('meals'), attendees: z.number().int().positive() }),
  lineBase.extend({ category: z.literal('mileage'), distanceKm: z.number().positive() }),
  lineBase.extend({ category: z.literal('software'), vendor: z.string() }),
  lineBase.extend({ category: z.literal('other') }),
])
export type LineItem = z.infer<typeof lineItemSchema>

export const findingSchema = z.object({
  ruleId: z.string(),
  /** A violation sends the claim to finance. A warning only asks the approver to look. */
  severity: z.enum(['warning', 'violation']),
  lineId: z.string().nullable(),
  message: z.string(),
})
export type Finding = z.infer<typeof findingSchema>

export const CLAIM_STATUSES = [
  'pending_manager',
  'pending_finance',
  'changes_requested',
  'approved',
  'rejected',
  'withdrawn',
] as const
export const claimStatusSchema = z.enum(CLAIM_STATUSES)
export type ClaimStatus = z.infer<typeof claimStatusSchema>

export const claimActionSchema = z.enum([
  'approve',
  'reject',
  'request_changes',
  'resubmit',
  'withdraw',
])
export type ClaimAction = z.infer<typeof claimActionSchema>

export const auditEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  actorId: z.string(),
  action: z.union([z.literal('submit'), claimActionSchema]),
  toStatus: claimStatusSchema,
  comment: z.string().nullable(),
})
export type AuditEvent = z.infer<typeof auditEventSchema>

export const claimSchema = z.object({
  id: z.string(),
  title: z.string(),
  purpose: z.string(),
  submitterId: z.string(),
  costCentreId: z.string(),
  status: claimStatusSchema,
  submittedAt: z.string(),
  updatedAt: z.string(),
  /** Goes up by one on every change. Sent back with each decision so the server can spot stale screens. */
  version: z.number().int(),
  totalPaise: z.number().int(),
  lines: z.array(lineItemSchema),
  findings: z.array(findingSchema),
  history: z.array(auditEventSchema),
})
export type Claim = z.infer<typeof claimSchema>

/** What list screens need. Leaving out lines and history keeps a 5,000-row response small. */
export const claimSummarySchema = claimSchema
  .pick({
    id: true,
    title: true,
    submitterId: true,
    costCentreId: true,
    status: true,
    submittedAt: true,
    version: true,
    totalPaise: true,
  })
  .extend({ lineCount: z.number().int(), findingCount: z.number().int() })
export type ClaimSummary = z.infer<typeof claimSummarySchema>

export const budgetSchema = z.object({
  costCentreId: z.string(),
  budgetPaise: z.number().int(),
  approvedPaise: z.number().int(),
  pendingPaise: z.number().int(),
})
export type Budget = z.infer<typeof budgetSchema>

export const referenceDataSchema = z.object({
  users: z.array(userSchema),
  costCentres: z.array(costCentreSchema),
  exchangeRates: z.record(z.enum(CURRENCIES), z.number().int()),
})
export type ReferenceData = z.infer<typeof referenceDataSchema>

export const overviewSchema = z.object({
  period: z.object({
    label: z.string(),
    start: isoDateSchema,
    end: isoDateSchema,
    elapsedShare: z.number(),
  }),
  departments: z.array(budgetSchema),
  months: z.array(z.object({ month: z.string(), approvedPaise: z.number().int() })),
  longestWaiting: z.array(claimSummarySchema),
  pendingCount: z.number().int(),
})
export type Overview = z.infer<typeof overviewSchema>

/** What the form sends. The server works out amounts in rupees, findings, total and status itself. */
export const claimPayloadSchema = z.object({
  title: z.string().trim().min(1),
  purpose: z.string().trim().min(1),
  costCentreId: z.string().min(1),
  lines: z.array(lineItemSchema).min(1),
})
export type ClaimPayload = z.infer<typeof claimPayloadSchema>
