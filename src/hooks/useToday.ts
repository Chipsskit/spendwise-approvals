import { useState } from 'react'
import { toIsoDate } from '@/domain/dates.ts'

/** Today as "YYYY-MM-DD", read once. Reading the clock during render would make rendering impure. */
export function useToday(): string {
  const [today] = useState(() => toIsoDate(new Date()))
  return today
}
