import { formatMoneyShort } from '@/domain/money.ts'
import type { Overview } from '@/domain/schemas.ts'

/** The one sentence a manager would want if they only had five seconds. */
export function summarise({ period, departments }: Pick<Overview, 'period' | 'departments'>): {
  headline: string
  pace: string
} {
  const budgetPaise = departments.reduce((sum, item) => sum + item.budgetPaise, 0)
  const approvedPaise = departments.reduce((sum, item) => sum + item.approvedPaise, 0)
  if (budgetPaise === 0) return { headline: 'No budget is set for this quarter.', pace: '' }

  const spent = Math.round((approvedPaise / budgetPaise) * 100)
  const passed = Math.round(period.elapsedShare * 100)
  return {
    headline: `${formatMoneyShort(approvedPaise)} of ${formatMoneyShort(budgetPaise)} is approved. That is ${spent}% of the budget.`,
    pace: passed === 100 ? 'The quarter is over.' : `${passed}% of the quarter has passed.`,
  }
}
