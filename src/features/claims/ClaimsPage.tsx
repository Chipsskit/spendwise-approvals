import { useGetClaimsQuery } from '@/api/api.ts'
import { Button } from '@/components/ui/Button.tsx'
import { cx } from '@/components/ui/cx.ts'
import { EmptyState, Loading, QueryError } from '@/components/ui/feedback.tsx'
import { PageHeading } from '@/components/ui/PageHeading.tsx'
import { formatMoney } from '@/domain/money.ts'
import type { ClaimSummary } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { DEFAULT_FILTERS, hasActiveFilters } from './claimFilters.ts'
import { ClaimFilterBar } from './ClaimFilterBar.tsx'
import { ClaimsTable } from './ClaimsTable.tsx'
import { useClaimFilters } from './useClaimFilters.ts'

export function ClaimsPage() {
  const { currentUser } = useWorkspace()
  const { filters, updateFilters } = useClaimFilters()
  // `data` keeps the previous result while a new filter loads, so the table never flickers to empty.
  const { data: claims, error, isFetching, refetch } = useGetClaimsQuery(filters)

  return (
    <>
      <PageHeading title={currentUser.role === 'employee' ? 'My claims' : 'Claims'} />
      <ClaimFilterBar filters={filters} onChange={updateFilters} />

      <output className="mt-5 mb-2 block min-h-6 text-ink-soft figures">
        {claims && !error && describeTotal(claims)}
      </output>

      {error ? (
        <QueryError title="The claims did not load" error={error} onRetry={refetch} />
      ) : !claims ? (
        <Loading label="Loading claims" />
      ) : claims.length === 0 ? (
        hasActiveFilters(filters) ? (
          <EmptyState title="No claims match these filters">
            <Button className="mt-2" onClick={() => updateFilters(DEFAULT_FILTERS)}>
              Clear filters
            </Button>
          </EmptyState>
        ) : (
          <EmptyState title="No claims yet">
            <p>Paid for something for work? Start a claim and it will show up here.</p>
          </EmptyState>
        )
      ) : (
        <div
          className={cx('transition-opacity', isFetching && 'opacity-60')}
          aria-busy={isFetching}
        >
          <ClaimsTable
            claims={claims}
            sort={filters.sort}
            direction={filters.direction}
            onSort={(sort, direction) => updateFilters({ sort, direction })}
          />
        </div>
      )}
    </>
  )
}

function describeTotal(claims: ClaimSummary[]): string {
  const total = claims.reduce((sum, claim) => sum + claim.totalPaise, 0)
  const count = claims.length.toLocaleString('en-IN')
  return `${count} ${claims.length === 1 ? 'claim' : 'claims'}, ${formatMoney(total)} in total`
}
