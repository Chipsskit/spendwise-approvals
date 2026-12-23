/** Calendar helpers. A plain date is always the text "YYYY-MM-DD", which sorts and compares correctly. */

const DAY_MS = 86_400_000

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Whole days from one plain date to another. Uses UTC so a daylight-saving change cannot add an hour. */
export function daysBetween(fromIsoDate: string, toIsoDateValue: string): number {
  return Math.round(
    (Date.parse(`${toIsoDateValue}T00:00Z`) - Date.parse(`${fromIsoDate}T00:00Z`)) / DAY_MS,
  )
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})
const monthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' })

export const formatDate = (iso: string): string => dateFormatter.format(new Date(iso))
export const formatDateTime = (iso: string): string => dateTimeFormatter.format(new Date(iso))
/** "2026-12" becomes "Dec 26". */
export const formatMonth = (yearMonth: string): string =>
  monthFormatter.format(new Date(`${yearMonth}-01T00:00`))

export interface FiscalQuarter {
  /** For example "Q3 FY27": October to December 2026. */
  label: string
  start: string
  end: string
}

/** Indian financial year: April to March, named after the year it ends in. */
export function getFiscalQuarter(date: Date): FiscalQuarter {
  const fiscalMonth = (date.getMonth() + 9) % 12 // April = 0, March = 11
  const quarterIndex = Math.floor(fiscalMonth / 3)
  const fiscalYearStart = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1
  const startMonth = 3 + quarterIndex * 3
  return {
    label: `Q${quarterIndex + 1} FY${String(fiscalYearStart + 1).slice(-2)}`,
    start: toIsoDate(new Date(fiscalYearStart, startMonth, 1)),
    end: toIsoDate(new Date(fiscalYearStart, startMonth + 3, 0)),
  }
}

export function getPreviousFiscalQuarter(date: Date): FiscalQuarter {
  const { start } = getFiscalQuarter(date)
  return getFiscalQuarter(addDays(new Date(`${start}T00:00`), -1))
}

/** How much of a quarter has passed, from 0 to 1. */
export function getElapsedShare(quarter: FiscalQuarter, today: string): number {
  const total = daysBetween(quarter.start, quarter.end) + 1
  const passed = daysBetween(quarter.start, today) + 1
  return Math.min(1, Math.max(0, passed / total))
}
