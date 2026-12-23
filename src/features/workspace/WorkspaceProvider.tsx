import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { useSelector } from 'react-redux'
import { useGetReferenceQuery } from '@/api/api.ts'
import { DEFAULT_USER_ID, selectUserId } from '@/api/sessionSlice.ts'
import { Loading, QueryError } from '@/components/ui/feedback.tsx'
import type { ReferenceData } from '@/domain/schemas.ts'
import { buildTree, getLeafIdsUnder } from '@/domain/tree.ts'
import { WorkspaceContext } from './workspaceContext.ts'
import type { Workspace } from './workspaceContext.ts'

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const userId = useSelector(selectUserId)
  const { data, error, refetch } = useGetReferenceQuery()

  // One stable object until the person or the data changes. Without useMemo, every render of this
  // provider would re-render every screen that reads the context.
  const workspace = useMemo(() => (data ? createWorkspace(data, userId) : null), [data, userId])

  if (workspace) return <WorkspaceContext value={workspace}>{children}</WorkspaceContext>

  return (
    <div className="mx-auto max-w-3xl p-6 pt-24">
      {error ? (
        <QueryError title="SpendWise could not start" error={error} onRetry={refetch} />
      ) : (
        <Loading label="Loading your workspace" />
      )}
    </div>
  )
}

function createWorkspace(
  { users, costCentres, exchangeRates }: ReferenceData,
  userId: string,
): Workspace {
  const usersById = new Map(users.map((user) => [user.id, user]))
  const centresById = new Map(costCentres.map((centre) => [centre.id, centre]))
  const costCentreTree = buildTree(costCentres)

  // A saved id can point at a person who no longer exists. Fall back instead of crashing.
  const currentUser = usersById.get(userId) ?? usersById.get(DEFAULT_USER_ID) ?? users[0]
  if (!currentUser) throw new Error('The server returned no users')

  const getCostCentrePath = (id: string): string => {
    const centre = centresById.get(id)
    if (!centre) return 'Unknown'
    return centre.parentId ? `${getCostCentrePath(centre.parentId)} / ${centre.name}` : centre.name
  }

  return {
    currentUser,
    users,
    costCentres,
    costCentreTree,
    managedCostCentreIds:
      currentUser.role === 'employee'
        ? new Set()
        : getLeafIdsUnder(costCentreTree, currentUser.costCentreId),
    exchangeRates,
    getUserName: (id) => usersById.get(id)?.name ?? 'Unknown',
    getCostCentreName: (id) => centresById.get(id)?.name ?? 'Unknown',
    getCostCentrePath,
  }
}
