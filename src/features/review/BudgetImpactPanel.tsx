import { useGetBudgetQuery } from '@/api/api.ts'
import { Skeleton } from '@/components/ui/feedback.tsx'
import { formatMoney } from '@/domain/money.ts'
import type { Claim } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { getBudgetImpact } from './budgetImpact.ts'

const percent = (share: number): string => `${Math.round(share * 100)}%`

export function BudgetImpactPanel({ claim }: { claim: Claim }) {
  const { getCostCentreName } = useWorkspace()
  const { data: budget, isError } = useGetBudgetQuery(claim.costCentreId)

  // The budget is helpful, not essential. If it fails, the reviewer can still decide.
  if (isError) return <p className="text-ink-soft">The budget for this cost centre did not load.</p>
  if (!budget) return <Skeleton className="h-16" />

  const impact = getBudgetImpact(budget, claim.totalPaise)
  // Past 100% the bar is rescaled, so the budget line moves left instead of the bar leaving its box.
  const scale = Math.max(1, impact.after)
  const name = getCostCentreName(claim.costCentreId)

  return (
    <section aria-label="Budget impact">
      <p>
        Approving takes {name} from <strong>{percent(impact.before)}</strong> to{' '}
        <strong>{percent(impact.after)}</strong> of this quarter’s budget.
      </p>
      <div aria-hidden className="relative mt-2 flex h-3 gap-0.5 bg-rule">
        <div className="bg-chart-approved" style={{ width: percentWidth(impact.before / scale) }} />
        <div
          className="min-w-1 rounded-r-sm bg-chart-pending"
          style={{ width: percentWidth((impact.after - impact.before) / scale) }}
        />
        {impact.isOver && (
          <div
            className="absolute -inset-y-1 w-0.5 bg-ink"
            style={{ left: percentWidth(1 / scale) }}
          />
        )}
      </div>
      <p
        className={
          impact.isOver
            ? 'mt-1.5 text-sm font-medium text-pink-ink'
            : 'mt-1.5 text-sm text-ink-soft'
        }
      >
        {impact.isOver
          ? `${formatMoney(-impact.remainingPaise)} over budget once approved.`
          : `${formatMoney(impact.remainingPaise)} left once approved.`}
      </p>
    </section>
  )
}

const percentWidth = (share: number): string => `${share * 100}%`
