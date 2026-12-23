import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { ClaimFilters } from '@/api/api.ts'
import { parseFilters, toSearchParams } from './claimFilters.ts'

export function useClaimFilters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  /** `replace` keeps every keystroke out of the history, so Back leaves the page instead of undoing a letter. */
  function updateFilters(changes: Partial<ClaimFilters>) {
    setSearchParams((current) => toSearchParams({ ...parseFilters(current), ...changes }), {
      replace: true,
      preventScrollReset: true,
    })
  }

  return { filters, updateFilters }
}
