import { Link, Navigate, useSearchParams } from 'react-router'
import { useGetOverviewQuery } from '@/api/api.ts'
import { buttonStyles } from '@/components/ui/buttonStyles.ts'
import { cx } from '@/components/ui/cx.ts'
import { Loading, QueryError, Skeleton } from '@/components/ui/feedback.tsx'
import { PageHeading } from '@/components/ui/PageHeading.tsx'
import { daysBetween, formatDate, toIsoDate } from '@/domain/dates.ts'
import { formatMoney, formatMoneyShort } from '@/domain/money.ts'
import type { ClaimSummary, Overview } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { useToday } from '@/hooks/useToday.ts'
import { BudgetLedger } from './BudgetLedger.tsx'
import { MonthlyChart } from './MonthlyChart.tsx'
import { summarise } from './summarise.ts'

export function OverviewPage() {
  const { currentUser } = useWorkspace()
  const [searchParams] = useSearchParams()
  const period = searchParams.get('period') === 'previous' ? 'previous' : 'current'
  const { currentData: overview, error, refetch } = useGetOverviewQuery(period)

  if (currentUser.role === 'employee') return <Navigate to="/claims" replace />

  return (
    <>
      <PageHeading title="Overview" className="sr-only" />
      <nav aria-label="Period" className="mb-5 flex gap-2">
        <PeriodLink to="/overview" isCurrent={period === 'current'}>
          This quarter
        </PeriodLink>
        <PeriodLink to="/overview?period=previous" isCurrent={period === 'previous'}>
          Last quarter
        </PeriodLink>
      </nav>

      {error ? (
        <QueryError title="The overview did not load" error={error} onRetry={refetch} />
      ) : overview ? (
        <OverviewContent overview={overview} />
      ) : (
        <Loading label="Loading the overview">
          <Skeleton className="h-10 max-w-2xl" />
          <Skeleton className="mt-8 h-64" />
          <Skeleton className="mt-8 h-64" />
        </Loading>
      )}
    </>
  )
}

function PeriodLink({
  to,
  isCurrent,
  children,
}: {
  to: string
  isCurrent: boolean
  children: string
}) {
  return (
    <Link
      to={to}
      aria-current={isCurrent || undefined}
      className={cx(
        'rounded-md border px-3 py-1.5 font-medium',
        isCurrent
          ? 'border-carbon bg-carbon text-on-carbon'
          : 'border-rule-strong bg-sheet hover:bg-blue-soft',
      )}
    >
      {children}
    </Link>
  )
}

function OverviewContent({ overview }: { overview: Overview }) {
  const { period, departments, months, longestWaiting, pendingCount } = overview
  const summary = summarise(overview)

  return (
    <>
      <p className="max-w-4xl text-3xl leading-tight font-semibold text-balance sm:text-4xl">
        {summary.headline}
      </p>
      <p className="mt-2 text-lg text-ink-soft">
        {period.label}, {formatDate(period.start)} to {formatDate(period.end)}. {summary.pace}
      </p>

      <section aria-labelledby="budgets-heading" className="mt-8 bg-sheet p-4 sm:p-6">
        <h2 id="budgets-heading" className="text-xl">
          Budgets
        </h2>
        <BudgetLedger budgets={departments} />
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="months-heading" className="min-w-0 bg-sheet p-4 sm:p-6">
          <h2 id="months-heading" className="text-xl">
            Approved each month
          </h2>
          <p className="text-ink-soft">Choose a month to see its claims.</p>
          <MonthlyChart months={months} />
        </section>

        <section aria-labelledby="waiting-heading" className="bg-sheet p-4 sm:p-6">
          <h2 id="waiting-heading" className="text-xl">
            Waiting for you
          </h2>
          {longestWaiting.length === 0 ? (
            <p className="mt-2 text-ink-soft">Nothing. You are up to date.</p>
          ) : (
            <>
              <ul className="mt-2">
                {longestWaiting.map((claim) => (
                  <WaitingClaim key={claim.id} claim={claim} />
                ))}
              </ul>
              <Link to="/review" className={buttonStyles('primary', 'mt-4 w-full')}>
                Review {pendingCount} {pendingCount === 1 ? 'claim' : 'claims'}
              </Link>
            </>
          )}
        </section>
      </div>
    </>
  )
}

function WaitingClaim({ claim }: { claim: ClaimSummary }) {
  const { getUserName } = useWorkspace()
  const today = useToday()
  const waited = daysBetween(toIsoDate(new Date(claim.submittedAt)), today)
  return (
    <li className="border-b border-rule">
      <Link to={`/review/${claim.id}`} className="block py-2.5 hover:bg-canary-soft">
        <span className="flex justify-between gap-3 font-medium">
          <span className="truncate">{claim.title}</span>
          <span className="figures" title={formatMoney(claim.totalPaise)}>
            {formatMoneyShort(claim.totalPaise)}
          </span>
        </span>
        <span className="flex justify-between gap-3 text-sm text-ink-soft figures">
          <span className="truncate">{getUserName(claim.submitterId)}</span>
          <span className="whitespace-nowrap">
            {waited} {waited === 1 ? 'day' : 'days'}
          </span>
        </span>
      </Link>
    </li>
  )
}
