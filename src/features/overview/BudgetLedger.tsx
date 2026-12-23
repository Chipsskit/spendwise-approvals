import { Link } from 'react-router'
import { formatMoneyShort } from '@/domain/money.ts'
import type { Budget } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'

const width = (share: number): string => `${share * 100}%`

/** A table first and a chart second: every bar repeats numbers that are written in the same row. */
export function BudgetLedger({ budgets }: { budgets: Budget[] }) {
  const { getCostCentreName } = useWorkspace()

  // One scale for every row, so the bars can be compared and the budget line falls in the same place.
  const scale = Math.max(
    1,
    ...budgets.map((item) =>
      item.budgetPaise > 0 ? (item.approvedPaise + item.pendingPaise) / item.budgetPaise : 0,
    ),
  )

  return (
    <>
      <ul aria-hidden className="mt-1 mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-sm bg-chart-approved" /> Approved
        </li>
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-sm bg-chart-pending" /> Waiting for approval
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-0.5 bg-ink" /> Budget
        </li>
      </ul>
      <table className="w-full border-collapse">
        <caption className="sr-only">
          Budget, approved and waiting amounts for each cost centre
        </caption>
        <thead>
          <tr className="border-b border-rule-strong text-left condensed">
            <th scope="col" className="w-40 py-2 pr-4 font-semibold max-sm:w-auto">
              Cost centre
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold max-md:hidden">
              Share of budget
            </th>
            <th scope="col" className="w-24 py-2 text-right font-semibold">
              Approved
            </th>
            <th scope="col" className="w-24 py-2 text-right font-semibold max-sm:hidden">
              Waiting
            </th>
            <th scope="col" className="w-32 py-2 text-right font-semibold">
              Left
            </th>
          </tr>
        </thead>
        <tbody>
          {budgets.map((item) => {
            const left = item.budgetPaise - item.approvedPaise
            return (
              <tr key={item.costCentreId} className="border-b border-rule">
                <th scope="row" className="py-3 pr-4 text-left font-medium">
                  <Link
                    to={`/claims?centre=${item.costCentreId}`}
                    className="underline underline-offset-2"
                  >
                    {getCostCentreName(item.costCentreId)}
                  </Link>
                </th>
                <td className="pr-4 max-md:hidden">
                  <div aria-hidden className="relative flex h-4 gap-0.5">
                    <div
                      className="absolute inset-y-1.5 left-0 h-1 bg-rule"
                      style={{ width: width(1 / scale) }}
                    />
                    <div
                      className="relative bg-chart-approved"
                      style={{ width: width(item.approvedPaise / item.budgetPaise / scale) }}
                    />
                    <div
                      className="relative rounded-r-sm bg-chart-pending"
                      style={{ width: width(item.pendingPaise / item.budgetPaise / scale) }}
                    />
                    <div
                      className="absolute -inset-y-1 w-0.5 bg-ink"
                      style={{ left: width(1 / scale) }}
                    />
                  </div>
                </td>
                <td className="py-3 text-right figures">{formatMoneyShort(item.approvedPaise)}</td>
                <td className="py-3 text-right figures max-sm:hidden">
                  {formatMoneyShort(item.pendingPaise)}
                </td>
                <td className="py-3 text-right whitespace-nowrap figures">
                  {left >= 0 ? (
                    formatMoneyShort(left)
                  ) : (
                    <strong className="font-semibold text-pink-ink">
                      {formatMoneyShort(-left)} over
                    </strong>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
