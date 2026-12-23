import { Navigate } from 'react-router'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'

/** Employees care about their own claims. Everyone else starts with the budget. */
export function HomeRedirect() {
  const { currentUser } = useWorkspace()
  return <Navigate to={currentUser.role === 'employee' ? '/claims' : '/overview'} replace />
}
