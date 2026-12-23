import { rupees } from '@/domain/money.ts'
import type { Claim, LineItem, User } from '@/domain/schemas.ts'

/** Test data builders: each test states only the fields it cares about. */

type LineOf<C extends LineItem['category']> = Extract<LineItem, { category: C }>

const lineDefaults = {
  date: '2026-12-10',
  description: 'Something',
  currency: 'INR',
  amountMinor: rupees(1_000),
  amountPaise: rupees(1_000),
  receipt: { name: 'receipt.pdf', sizeBytes: 1_000 },
} as const

let nextId = 1

export function buildOtherLine(overrides: Partial<LineOf<'other'>> = {}): LineItem {
  return { ...lineDefaults, id: `line-${nextId++}`, category: 'other', ...overrides }
}

export function buildMealLine(overrides: Partial<LineOf<'meals'>> = {}): LineItem {
  return { ...lineDefaults, id: `line-${nextId++}`, category: 'meals', attendees: 1, ...overrides }
}

export function buildLodgingLine(overrides: Partial<LineOf<'lodging'>> = {}): LineItem {
  return { ...lineDefaults, id: `line-${nextId++}`, category: 'lodging', nights: 1, ...overrides }
}

export function buildMileageLine(overrides: Partial<LineOf<'mileage'>> = {}): LineItem {
  return {
    ...lineDefaults,
    id: `line-${nextId++}`,
    category: 'mileage',
    distanceKm: 100,
    receipt: null,
    ...overrides,
  }
}

export function buildClaim(overrides: Partial<Claim> = {}): Claim {
  return {
    id: 'CLM-1',
    title: 'Client visit',
    purpose: 'Quarterly review',
    submitterId: 'u-employee',
    costCentreId: 'eng-platform',
    status: 'pending_manager',
    submittedAt: '2026-12-12T05:00:00.000Z',
    updatedAt: '2026-12-12T05:00:00.000Z',
    version: 1,
    totalPaise: rupees(1_000),
    lines: [buildOtherLine()],
    findings: [],
    history: [],
    ...overrides,
  }
}

export const employee: User = {
  id: 'u-employee',
  name: 'Ananya Rao',
  role: 'employee',
  costCentreId: 'eng-platform',
}
export const manager: User = {
  id: 'u-manager',
  name: 'Vikram Menon',
  role: 'manager',
  costCentreId: 'eng',
}
export const finance: User = {
  id: 'u-finance',
  name: 'Farah Qureshi',
  role: 'finance',
  costCentreId: 'finance',
}
