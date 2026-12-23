import { Link, useNavigate } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { formatMonth } from '@/domain/dates.ts'
import { formatMoney, formatMoneyShort } from '@/domain/money.ts'
import type { Overview } from '@/domain/schemas.ts'
import { getNiceTicks } from './niceTicks.ts'

type Month = Overview['months'][number]

const claimsLink = (month: string): string => `/claims?status=approved&month=${month}`

export function MonthlyChart({ months }: { months: Month[] }) {
  const navigate = useNavigate()
  const ticks = getNiceTicks(Math.max(...months.map((month) => month.approvedPaise)))

  return (
    <>
      <div className="mt-4 h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={months}
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--rule)" />
            <XAxis
              dataKey="month"
              tickFormatter={formatMonth}
              tick={{ fill: 'var(--ink-soft)', fontSize: 13 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--rule-strong)' }}
              minTickGap={12}
            />
            <YAxis
              width={64}
              tickFormatter={formatMoneyShort}
              tick={{ fill: 'var(--ink-soft)', fontSize: 13 }}
              tickLine={false}
              axisLine={false}
              ticks={ticks}
              domain={[0, ticks.at(-1) ?? 0]}
            />
            <Tooltip
              cursor={{ fill: 'var(--canary-soft)' }}
              content={MonthTooltip}
              isAnimationActive={false}
            />
            <Bar
              dataKey="approvedPaise"
              fill="var(--chart-approved)"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={false}
              className="cursor-pointer"
              onClick={({ payload }: { payload?: Month }) => {
                if (payload) void navigate(claimsLink(payload.month))
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* The same numbers as links. This is the version for keyboards, screen readers and exact values. */}
      <details className="mt-3">
        <summary className="cursor-pointer font-medium underline underline-offset-2">
          Show as a table
        </summary>
        <table className="mt-2 w-full max-w-md">
          <caption className="sr-only">Approved spending for each of the last 12 months</caption>
          <thead>
            <tr className="border-b border-rule-strong text-left condensed">
              <th scope="col" className="py-1.5 font-semibold">
                Month
              </th>
              <th scope="col" className="py-1.5 text-right font-semibold">
                Approved
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map(({ month, approvedPaise }) => (
              <tr key={month} className="border-b border-rule">
                <th scope="row" className="py-1.5 text-left font-normal">
                  <Link to={claimsLink(month)} className="underline underline-offset-2">
                    {formatMonth(month)}
                  </Link>
                </th>
                <td className="py-1.5 text-right figures">{formatMoney(approvedPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}

function MonthTooltip({ active, payload }: TooltipContentProps) {
  const month = payload[0]?.payload as Month | undefined
  if (!active || !month) return null
  return (
    <div className="rounded-md border border-rule-strong bg-sheet px-3 py-2 shadow-lg">
      <p className="font-semibold figures">{formatMoney(month.approvedPaise)}</p>
      <p className="text-sm text-ink-soft">Approved in {formatMonth(month.month)}</p>
    </div>
  )
}
