import { z } from 'zod'
import type { ClaimFilters } from '@/api/api.ts'
import { CLAIM_STATUSES } from '@/domain/schemas.ts'

/**
 * The filters live in the URL, not in component state. That makes a filtered list something you can
 * refresh, bookmark, send to a colleague, or leave and come back to.
 */

export const DEFAULT_FILTERS: ClaimFilters = {
  search: '',
  statuses: [],
  costCentreIds: [],
  flaggedOnly: false,
  month: null,
  sort: 'submittedAt',
  direction: 'desc',
}

const listParam = z.string().transform((text) => text.split(',').filter(Boolean))

/** `.catch()` gives every parameter a safe fallback, because anyone can type anything into a URL. */
const paramsSchema = z.object({
  q: z.string().catch(''),
  status: listParam.pipe(z.array(z.enum(CLAIM_STATUSES))).catch([]),
  centre: listParam.catch([]),
  flagged: z.literal('1').optional().catch(undefined),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .nullable()
    .catch(null),
  sort: z.enum(['submittedAt', 'totalPaise', 'submitter']).catch(DEFAULT_FILTERS.sort),
  dir: z.enum(['asc', 'desc']).catch(DEFAULT_FILTERS.direction),
})

export function parseFilters(params: URLSearchParams): ClaimFilters {
  const parsed = paramsSchema.parse(Object.fromEntries(params))
  return {
    search: parsed.q,
    statuses: parsed.status,
    costCentreIds: parsed.centre,
    flaggedOnly: parsed.flagged === '1',
    month: parsed.month,
    sort: parsed.sort,
    direction: parsed.dir,
  }
}

/** Writes only what differs from the default, so an unfiltered list has a clean address. */
export function toSearchParams(filters: ClaimFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.search) params.set('q', filters.search)
  if (filters.statuses.length > 0) params.set('status', filters.statuses.join(','))
  if (filters.costCentreIds.length > 0) params.set('centre', filters.costCentreIds.join(','))
  if (filters.flaggedOnly) params.set('flagged', '1')
  if (filters.month) params.set('month', filters.month)
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set('sort', filters.sort)
  if (filters.direction !== DEFAULT_FILTERS.direction) params.set('dir', filters.direction)
  return params
}

/** Sorting is not a filter, so it does not count as something to clear. */
export const hasActiveFilters = (filters: ClaimFilters): boolean =>
  toSearchParams({ ...filters, sort: DEFAULT_FILTERS.sort, direction: DEFAULT_FILTERS.direction })
    .size > 0
