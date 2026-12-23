import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import type { ClaimFilters } from '@/api/api.ts'
import { Button } from '@/components/ui/Button.tsx'
import { cx } from '@/components/ui/cx.ts'
import { Field, inputStyles } from '@/components/ui/Field.tsx'
import { TreeSelect } from '@/components/ui/TreeSelect.tsx'
import { formatMonth } from '@/domain/dates.ts'
import { STATUS_LABELS } from '@/domain/labels.ts'
import { CLAIM_STATUSES } from '@/domain/schemas.ts'
import { compressSelection, expandSelection } from '@/domain/tree.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { useDebouncedValue } from '@/hooks/useDebouncedValue.ts'
import { DEFAULT_FILTERS, hasActiveFilters } from './claimFilters.ts'

interface ClaimFilterBarProps {
  filters: ClaimFilters
  onChange: (changes: Partial<ClaimFilters>) => void
}

export function ClaimFilterBar({ filters, onChange }: ClaimFilterBarProps) {
  const { currentUser, costCentreTree } = useWorkspace()
  const selectedLeaves = useMemo(
    () => expandSelection(costCentreTree, filters.costCentreIds),
    [costCentreTree, filters.costCentreIds],
  )

  return (
    <section aria-label="Filters" className="mt-5">
      <div className="grid gap-4 md:grid-cols-[1fr_18rem_auto] md:items-end">
        <SearchField value={filters.search} onChange={(search) => onChange({ search })} />
        {currentUser.role !== 'employee' && (
          <TreeSelect
            label="Cost centre"
            allLabel="All cost centres"
            roots={costCentreTree}
            selectedLeaves={selectedLeaves}
            onChange={(leaves) =>
              onChange({ costCentreIds: compressSelection(costCentreTree, leaves) })
            }
          />
        )}
        <label className="flex min-h-10 items-center gap-2 font-medium whitespace-nowrap">
          <input
            type="checkbox"
            checked={filters.flaggedOnly}
            onChange={(event) => onChange({ flaggedOnly: event.target.checked })}
            className="size-5 accent-carbon"
          />
          Policy flags only
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {CLAIM_STATUSES.map((status) => {
          const isOn = filters.statuses.includes(status)
          return (
            <button
              key={status}
              type="button"
              aria-pressed={isOn}
              onClick={() =>
                onChange({
                  statuses: isOn
                    ? filters.statuses.filter((other) => other !== status)
                    : [...filters.statuses, status],
                })
              }
              className={cx(
                'min-h-9 rounded-md border px-3 text-sm font-medium',
                isOn
                  ? 'border-carbon bg-carbon text-on-carbon'
                  : 'border-rule-strong bg-sheet hover:bg-blue-soft',
              )}
            >
              {STATUS_LABELS[status]}
            </button>
          )
        })}
        {filters.month && (
          <button
            type="button"
            onClick={() => onChange({ month: null })}
            className="min-h-9 rounded-md bg-canary px-3 text-sm font-medium text-canary-ink"
          >
            Submitted in {formatMonth(filters.month)} <span aria-hidden>×</span>
            <span className="sr-only">, remove this filter</span>
          </button>
        )}
        {hasActiveFilters(filters) && (
          <Button
            variant="quiet"
            className="px-2 text-sm underline underline-offset-2"
            onClick={() =>
              onChange({ ...DEFAULT_FILTERS, sort: filters.sort, direction: filters.direction })
            }
          >
            Clear filters
          </Button>
        )}
      </div>
    </section>
  )
}

/** Shows each letter at once, but only updates the URL (and so the request) when typing pauses. */
function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  const settledText = useDebouncedValue(text, 250)

  // The URL changed from outside (Clear filters, Back): show its value. Setting state during render,
  // guarded by a comparison, is React's own advice here instead of an effect that renders twice.
  if (value !== lastValue) {
    setLastValue(value)
    if (value !== settledText) setText(value)
  }

  const publish = useEffectEvent((next: string) => {
    if (next !== value) onChange(next)
  })
  useEffect(() => publish(settledText), [settledText])

  return (
    <Field label="Search">
      {(control) => (
        <input
          {...control}
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Claim number, title or person"
          className={inputStyles}
        />
      )}
    </Field>
  )
}
