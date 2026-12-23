import type { Budget } from '@/domain/schemas.ts'

export interface BudgetImpact {
  /** Shares of the budget from 0 to 1. More than 1 means over budget. */
  before: number
  after: number
  isOver: boolean
  /** Paise left once this claim is approved. Negative when over. */
  remainingPaise: number
}

/** What approving one claim would do to its cost centre's budget this quarter. */
export function getBudgetImpact(
  { budgetPaise, approvedPaise }: Budget,
  claimPaise: number,
): BudgetImpact {
  const afterPaise = approvedPaise + claimPaise
  return {
    before: budgetPaise > 0 ? approvedPaise / budgetPaise : 0,
    after: budgetPaise > 0 ? afterPaise / budgetPaise : 0,
    isOver: afterPaise > budgetPaise,
    remainingPaise: budgetPaise - afterPaise,
  }
}

/** "94%". Close to the limit it adds a decimal, because "100%" would hide which side of it we are on. */
export function formatShare(share: number): string {
  const isNearLimit = share !== 1 && Math.abs(share - 1) < 0.01
  return `${(share * 100).toFixed(isNearLimit ? 1 : 0)}%`
}
