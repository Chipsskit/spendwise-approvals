import { addDays, daysBetween, toIsoDate } from '@/domain/dates.ts'
import { convertToPaise, rupees } from '@/domain/money.ts'
import type { Currency } from '@/domain/money.ts'
import { checkPolicy, getTotalPaise, needsFinanceApproval, POLICY } from '@/domain/policy.ts'
import type { AuditEvent, Claim, ClaimStatus, LineItem, User } from '@/domain/schemas.ts'
import { EMPLOYEE_ID, exchangeRates, FINANCE_ID, MANAGER_ID, users } from './organisation.ts'
import { createRandom } from './random.ts'
import type { Random } from './random.ts'

/** Builds a year of claims ending today. Dates move with the calendar, so the demo never looks abandoned. */

const CITIES = [
  'Bengaluru',
  'Mumbai',
  'Pune',
  'Hyderabad',
  'Chennai',
  'Delhi',
  'Kochi',
  'Ahmedabad',
]
const VENDORS = [
  'Testing licence',
  'Design tool seats',
  'Cloud training credits',
  'Monitoring add-on',
]
const OTHER = [
  'Conference ticket',
  'Office supplies',
  'Courier charges',
  'Reference books',
  'Visa fee',
]

type Draft = Omit<LineItem, 'id' | 'amountPaise'>

/** `Omit` on a union drops the category-specific fields, so they are added back by each branch below. */
const makeLine = (id: string, line: Draft & Record<string, unknown>): LineItem =>
  ({
    ...line,
    id,
    amountPaise: convertToPaise(line.amountMinor, line.currency, exchangeRates),
  }) as LineItem

function randomLine(random: Random, id: string, date: string, city: string): LineItem {
  const receipt = random.chance(0.96)
    ? { name: `receipt-${id}.pdf`, sizeBytes: random.int(40_000, 900_000) }
    : null
  const inr = { date, currency: 'INR' as Currency, receipt }

  const kind = random.int(1, 100)
  if (kind <= 28) {
    const from = random.pick(CITIES.filter((item) => item !== city))
    const amountMinor = rupees(random.int(900, 9_800))
    return makeLine(id, {
      ...inr,
      category: 'travel',
      description: `${from} to ${city}`,
      amountMinor,
      from,
      to: city,
    })
  }
  if (kind <= 46) {
    const nights = random.int(1, 4)
    const amountMinor = rupees(nights * random.int(3_200, 8_600))
    return makeLine(id, {
      ...inr,
      category: 'lodging',
      description: `Hotel in ${city}`,
      amountMinor,
      nights,
    })
  }
  if (kind <= 70) {
    const attendees = random.int(1, 8)
    const amountMinor = rupees(attendees * random.int(280, 1_580))
    return makeLine(id, {
      ...inr,
      category: 'meals',
      description: attendees > 1 ? 'Team dinner' : 'Lunch',
      amountMinor,
      attendees,
    })
  }
  if (kind <= 80) {
    const distanceKm = random.int(12, 240)
    const amountMinor = distanceKm * POLICY.mileageRatePerKmPaise
    return makeLine(id, {
      ...inr,
      receipt: null,
      category: 'mileage',
      description: 'Client site and back',
      amountMinor,
      distanceKm,
    })
  }
  if (kind <= 90) {
    const inDollars = random.chance(0.5)
    const vendor = random.pick(VENDORS)
    const amountMinor = inDollars ? random.int(1_900, 24_000) : rupees(random.int(1_200, 18_000))
    return makeLine(id, {
      ...inr,
      currency: inDollars ? 'USD' : 'INR',
      category: 'software',
      description: vendor,
      amountMinor,
      vendor,
    })
  }
  return makeLine(id, {
    ...inr,
    category: 'other',
    description: random.pick(OTHER),
    amountMinor: rupees(random.int(300, 12_000)),
  })
}

function titleFor(lines: LineItem[], city: string, random: Random): string {
  const categories = new Set(lines.map((line) => line.category))
  if (categories.has('lodging'))
    return random.pick([`Client visit, ${city}`, `Workshop in ${city}`, `${city} customer week`])
  if (categories.has('travel')) return random.pick([`Travel to ${city}`, `Day trip, ${city}`])
  if (categories.has('software')) return random.pick(['Tools and licences', 'Software renewal'])
  if (categories.has('meals'))
    return random.pick(['Team dinner', 'Client lunch', 'Release celebration'])
  if (categories.has('mileage')) return 'Site visits by car'
  return random.pick(['Office purchases', 'Event costs', 'Books and courses'])
}

/** Recent claims are mostly still open. Older ones have been decided. Nobody decides within two days. */
function randomStatus(random: Random, ageDays: number, needsFinance: boolean): ClaimStatus {
  const roll = random.int(1, 100)
  if (ageDays < 2) return 'pending_manager'
  if (ageDays <= 24) {
    if (needsFinance && roll <= 55) return 'pending_finance'
    if (roll <= 26) return 'pending_manager'
    if (roll <= 32) return 'changes_requested'
  }
  if (roll <= 92) return 'approved'
  return roll <= 97 ? 'rejected' : 'withdrawn'
}

const managerFor = (submitter: User): string => {
  const department = submitter.costCentreId.split('-')[0]
  return (
    users.find((user) => user.role === 'manager' && user.costCentreId === department)?.id ??
    MANAGER_ID
  )
}

function buildHistory(
  claim: Omit<Claim, 'history' | 'version' | 'updatedAt'>,
  submitter: User,
): AuditEvent[] {
  const submitted = new Date(claim.submittedAt)
  const event = (
    step: number,
    actorId: string,
    action: AuditEvent['action'],
    toStatus: ClaimStatus,
    comment: string | null = null,
  ): AuditEvent => ({
    id: `${claim.id}-${step}`,
    at: new Date(submitted.getTime() + step * 7 * 3_600_000).toISOString(),
    actorId,
    action,
    toStatus,
    comment,
  })

  const managerId = managerFor(submitter)
  const events = [event(0, submitter.id, 'submit', 'pending_manager')]
  const viaFinance = needsFinanceApproval(claim)
  switch (claim.status) {
    case 'pending_manager':
      break
    case 'pending_finance':
      events.push(event(1, managerId, 'approve', 'pending_finance'))
      break
    case 'approved':
      events.push(event(1, managerId, 'approve', viaFinance ? 'pending_finance' : 'approved'))
      if (viaFinance) events.push(event(2, FINANCE_ID, 'approve', 'approved'))
      break
    case 'rejected':
      events.push(
        event(1, managerId, 'reject', 'rejected', 'This was already paid on the company card.'),
      )
      break
    case 'changes_requested':
      events.push(
        event(
          1,
          managerId,
          'request_changes',
          'changes_requested',
          'Please attach the missing receipt.',
        ),
      )
      break
    case 'withdrawn':
      events.push(event(1, submitter.id, 'withdraw', 'withdrawn'))
      break
  }
  return events
}

interface FinishInput {
  id: string
  title: string
  purpose: string
  submitter: User
  submittedAt: Date
  lines: LineItem[]
  status: ClaimStatus | ((needsFinance: boolean) => ClaimStatus)
}

function finishClaim({ submitter, submittedAt, lines, status, ...rest }: FinishInput): Claim {
  const findings = checkPolicy({ lines, submittedOn: toIsoDate(submittedAt) })
  const totalPaise = getTotalPaise(lines)
  const base = {
    ...rest,
    submitterId: submitter.id,
    costCentreId: submitter.costCentreId,
    submittedAt: submittedAt.toISOString(),
    lines,
    findings,
    totalPaise,
    status:
      typeof status === 'function'
        ? status(needsFinanceApproval({ totalPaise, findings }))
        : status,
  }
  const history = buildHistory(base, submitter)
  return {
    ...base,
    history,
    version: history.length,
    updatedAt: history.at(-1)?.at ?? base.submittedAt,
  }
}

/** A few hand-written claims, so the first things a visitor opens tell a clear story. */
function buildStoryClaims(now: Date, firstNumber: number): Claim[] {
  const person = (id: string): User =>
    users.find((user) => user.id === id) ?? {
      id,
      name: id,
      role: 'employee',
      costCentreId: 'eng-tools',
    }
  const morning = (daysAgo: number): Date => {
    const date = addDays(now, -daysAgo)
    date.setHours(10, 15, 0, 0)
    return date
  }
  const on = (daysAgo: number): string => toIsoDate(addDays(now, -daysAgo))
  const receipt = (name: string) => ({ name, sizeBytes: 184_000 })
  const id = (offset: number): string => `CLM-${firstNumber + offset}`

  return [
    finishClaim({
      id: id(0),
      title: 'Testing conference, Berlin',
      purpose: 'Speaking slot on browser test reliability, plus two days of workshops.',
      submitter: person('u-4'),
      submittedAt: morning(27),
      status: 'pending_manager',
      lines: [
        makeLine('a1', {
          category: 'travel',
          date: on(34),
          description: 'Return flight',
          currency: 'EUR',
          amountMinor: 41_250,
          receipt: receipt('flight.pdf'),
          from: 'Bengaluru',
          to: 'Berlin',
        }),
        makeLine('a2', {
          category: 'lodging',
          date: on(33),
          description: 'Hotel near the venue',
          currency: 'EUR',
          amountMinor: 38_700,
          receipt: receipt('hotel.pdf'),
          nights: 3,
        }),
        makeLine('a3', {
          category: 'meals',
          date: on(32),
          description: 'Dinner with the organisers',
          currency: 'EUR',
          amountMinor: 9_600,
          receipt: receipt('dinner.jpg'),
          attendees: 4,
        }),
        makeLine('a4', {
          category: 'other',
          date: on(31),
          description: 'Airport transfer',
          currency: 'EUR',
          amountMinor: 3_450,
          receipt: null,
        }),
      ],
    }),
    finishClaim({
      id: id(1),
      title: 'Phones for device testing',
      purpose: 'Two mid-range Android phones. Most of our crash reports come from these models.',
      submitter: person('u-3'),
      submittedAt: morning(26),
      status: 'pending_manager',
      lines: [
        makeLine('b1', {
          category: 'other',
          date: on(28),
          description: 'Android phone',
          currency: 'INR',
          amountMinor: rupees(18_499),
          receipt: receipt('phone-1.pdf'),
        }),
        makeLine('b2', {
          category: 'other',
          date: on(28),
          description: 'Android phone',
          currency: 'INR',
          amountMinor: rupees(18_499),
          receipt: receipt('phone-2.pdf'),
        }),
      ],
    }),
    finishClaim({
      id: id(2),
      title: 'Team lunch after the release',
      purpose: 'Lunch for the seven people who worked the release weekend.',
      submitter: person('u-1'),
      submittedAt: morning(25),
      status: 'pending_manager',
      lines: [
        makeLine('c1', {
          category: 'meals',
          date: on(26),
          description: 'Lunch',
          currency: 'INR',
          amountMinor: rupees(8_960),
          receipt: receipt('lunch.jpg'),
          attendees: 7,
        }),
      ],
    }),
    finishClaim({
      id: id(3),
      title: 'Frontend workshop, Pune',
      purpose: 'Two-day workshop on performance profiling. Notes shared with the team.',
      submitter: person(EMPLOYEE_ID),
      submittedAt: morning(12),
      status: 'changes_requested',
      lines: [
        makeLine('d1', {
          category: 'travel',
          date: on(16),
          description: 'Bus, both ways',
          currency: 'INR',
          amountMinor: rupees(2_860),
          receipt: receipt('bus.pdf'),
          from: 'Bengaluru',
          to: 'Pune',
        }),
        makeLine('d2', {
          category: 'lodging',
          date: on(15),
          description: 'Hotel, two nights',
          currency: 'INR',
          amountMinor: rupees(9_400),
          receipt: null,
          nights: 2,
        }),
      ],
    }),
    finishClaim({
      id: id(4),
      title: 'Design tool renewal',
      purpose: 'Yearly seat used to inspect handoffs.',
      submitter: person(EMPLOYEE_ID),
      submittedAt: morning(4),
      status: 'pending_manager',
      lines: [
        makeLine('e1', {
          category: 'software',
          date: on(5),
          description: 'Yearly seat',
          currency: 'USD',
          amountMinor: 14_400,
          receipt: receipt('invoice.pdf'),
          vendor: 'Design tool',
        }),
      ],
    }),
  ]
}

export interface SeedOptions {
  now: Date
  count?: number
}

const DAYS_OF_HISTORY = 365

export function createSeedClaims({ now, count = 5_000 }: SeedOptions): Claim[] {
  const random = createRandom(2_026)
  const submitters = users.filter((user) => user.role === 'employee')
  const firstNumber = 10_001

  // Oldest first, so claim numbers go up with time like they would in a real system.
  const ages = Array.from({ length: count }, () => random.int(0, DAYS_OF_HISTORY)).toSorted(
    (a, b) => b - a,
  )

  const generated = ages.map((ageDays, index) => {
    const submitter = random.pick(submitters)
    const submittedAt = addDays(now, -ageDays)
    // Today's claims are placed before now, never in the future.
    if (ageDays === 0) submittedAt.setTime(submittedAt.getTime() - random.int(1, 90) * 60_000)
    else submittedAt.setHours(random.int(9, 18), random.int(0, 59), 0, 0)

    const city = random.pick(CITIES)
    const id = `CLM-${firstNumber + index}`
    const lines = Array.from({ length: random.int(1, 4) }, (_, lineIndex) =>
      randomLine(
        random,
        `${id}-${lineIndex + 1}`,
        toIsoDate(addDays(submittedAt, -random.int(0, 20))),
        city,
      ),
    )
    const daysOld = daysBetween(toIsoDate(submittedAt), toIsoDate(now))
    return finishClaim({
      id,
      title: titleFor(lines, city, random),
      purpose: random.pick([
        'Agreed with the customer in the last review.',
        'Part of the quarterly plan.',
        'Requested by the team lead.',
      ]),
      submitter,
      submittedAt,
      lines,
      status: (needsFinance) => randomStatus(random, daysOld, needsFinance),
    })
  })

  return [...generated, ...buildStoryClaims(now, firstNumber + count)]
}
