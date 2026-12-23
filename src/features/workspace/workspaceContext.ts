import { createContext, use } from 'react'
import type { ExchangeRates } from '@/domain/money.ts'
import type { CostCentre, User } from '@/domain/schemas.ts'
import type { TreeNode } from '@/domain/tree.ts'

/** Data every screen needs and that rarely changes: who I am, the people, the cost centres, the rates. */
export interface Workspace {
  currentUser: User
  users: readonly User[]
  costCentres: readonly CostCentre[]
  costCentreTree: readonly TreeNode<CostCentre>[]
  /** Every cost centre under the current user's own. Empty for employees. */
  managedCostCentreIds: ReadonlySet<string>
  exchangeRates: ExchangeRates
  getUserName: (id: string) => string
  getCostCentreName: (id: string) => string
  /** "Engineering / Platform / Cloud" */
  getCostCentrePath: (id: string) => string
}

export const WorkspaceContext = createContext<Workspace | null>(null)

/** Throws instead of returning null, so no component needs an "is it loaded yet?" check. */
export function useWorkspace(): Workspace {
  const workspace = use(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace must be used inside <WorkspaceProvider>')
  return workspace
}
