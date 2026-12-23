import { daysBetween, formatDate } from './dates.ts'
import { formatMoneyInText, rupees } from './money.ts'
import type { Finding, LineItem } from './schemas.ts'

/**
 * The expense policy as data plus small functions. The form runs it to warn while someone types, and the
 * server runs the same code to decide. The browser's answer is only ever a preview.
 */
export const POLICY = {
  receiptRequiredFromPaise: rupees(500),
  mealCapPerPersonPaise: rupees(1_500),
  lodgingCapPerNightPaise: rupees(8_000),
  mileageRatePerKmPaise: rupees(12),
  maxAgeDays: 60,
  financeApprovalFromPaise: rupees(50_000),
} as const

export interface PreviousLine {
  claimId: string
  date: string
  category: LineItem['category']
  amountPaise: number
}

export interface PolicyInput {
  lines: LineItem[]
  submittedOn: string
  /** Lines from the same person's other claims. Only the server knows these. */
  previousLines?: PreviousLine[]
}

type PolicyRule = (input: PolicyInput) => Finding[]

const missingReceipt: PolicyRule = ({ lines }) =>
  lines
    .filter(
      (line) =>
        line.category !== 'mileage' &&
        !line.receipt &&
        line.amountPaise >= POLICY.receiptRequiredFromPaise,
    )
    .map((line) => ({
      ruleId: 'missing-receipt',
      severity: 'violation',
      lineId: line.id,
      message: `No receipt. One is needed from ${formatMoneyInText(POLICY.receiptRequiredFromPaise)}.`,
    }))

const mealOverCap: PolicyRule = ({ lines }) =>
  lines.flatMap((line): Finding[] => {
    if (line.category !== 'meals') return []
    const perPerson = Math.round(line.amountPaise / line.attendees)
    if (perPerson <= POLICY.mealCapPerPersonPaise) return []
    return [
      {
        ruleId: 'meal-over-cap',
        severity: 'warning',
        lineId: line.id,
        message: `${formatMoneyInText(perPerson)} per person. The limit is ${formatMoneyInText(POLICY.mealCapPerPersonPaise)}.`,
      },
    ]
  })

const lodgingOverCap: PolicyRule = ({ lines }) =>
  lines.flatMap((line): Finding[] => {
    if (line.category !== 'lodging') return []
    const perNight = Math.round(line.amountPaise / line.nights)
    if (perNight <= POLICY.lodgingCapPerNightPaise) return []
    return [
      {
        ruleId: 'lodging-over-cap',
        severity: 'warning',
        lineId: line.id,
        message: `${formatMoneyInText(perNight)} per night. The limit is ${formatMoneyInText(POLICY.lodgingCapPerNightPaise)}.`,
      },
    ]
  })

const tooOld: PolicyRule = ({ lines, submittedOn }) =>
  lines
    .filter((line) => daysBetween(line.date, submittedOn) > POLICY.maxAgeDays)
    .map((line) => ({
      ruleId: 'too-old',
      severity: 'violation',
      lineId: line.id,
      message: `Dated ${formatDate(line.date)}, more than ${POLICY.maxAgeDays} days before it was submitted.`,
    }))

const duplicateKey = (line: Pick<LineItem, 'date' | 'category' | 'amountPaise'>): string =>
  `${line.date}|${line.category}|${line.amountPaise}`

/** One pass with a Map: O(n) instead of comparing every line with every other line. */
const possibleDuplicate: PolicyRule = ({ lines, previousLines = [] }) => {
  const seen = new Map<string, string>()
  for (const line of previousLines) seen.set(duplicateKey(line), `claim ${line.claimId}`)

  const findings: Finding[] = []
  for (const line of lines) {
    const key = duplicateKey(line)
    const match = seen.get(key)
    if (match && line.amountPaise > 0) {
      findings.push({
        ruleId: 'possible-duplicate',
        severity: 'violation',
        lineId: line.id,
        message: `Same date, category and amount as ${match}.`,
      })
    } else {
      seen.set(key, 'another line in this claim')
    }
  }
  return findings
}

/** To add a rule, write one function and list it here. Nothing else changes. */
const RULES: PolicyRule[] = [missingReceipt, possibleDuplicate, tooOld, mealOverCap, lodgingOverCap]

export const checkPolicy = (input: PolicyInput): Finding[] => RULES.flatMap((rule) => rule(input))

export const getTotalPaise = (lines: Pick<LineItem, 'amountPaise'>[]): number =>
  lines.reduce((total, line) => total + line.amountPaise, 0)

/** Large claims and policy violations need a second approval from finance. */
export const needsFinanceApproval = (claim: { totalPaise: number; findings: Finding[] }): boolean =>
  claim.totalPaise >= POLICY.financeApprovalFromPaise ||
  claim.findings.some((finding) => finding.severity === 'violation')
