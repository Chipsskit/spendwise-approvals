import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useGetClaimQuery } from '@/api/api.ts'
import { toApiProblem } from '@/api/problem.ts'
import { Button } from '@/components/ui/Button.tsx'
import { buttonStyles } from '@/components/ui/buttonStyles.ts'
import { Dialog } from '@/components/ui/Dialog.tsx'
import { EmptyState, Loading, QueryError } from '@/components/ui/feedback.tsx'
import { PageHeading } from '@/components/ui/PageHeading.tsx'
import type { Claim } from '@/domain/schemas.ts'
import { getAvailableActions } from '@/domain/workflow.ts'
import { useDecision } from '@/features/review/useDecision.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { ClaimSheet } from './ClaimSheet.tsx'

export function ClaimPage() {
  const { claimId = '' } = useParams()
  const { data: claim, error, refetch } = useGetClaimQuery(claimId)

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeading title={claim ? `${claim.id}, ${claim.title}` : claimId} className="sr-only" />
      <Link to="/claims" className="mb-3 inline-block font-medium underline underline-offset-2">
        All claims
      </Link>
      {claim ? (
        <ClaimWithActions claim={claim} />
      ) : !error ? (
        <Loading label={`Loading ${claimId}`} />
      ) : toApiProblem(error).code === 'NOT_FOUND' ? (
        <EmptyState title="You cannot open this claim">
          <p>It does not exist, or it belongs to a team you do not manage.</p>
        </EmptyState>
      ) : (
        <QueryError title={`${claimId} did not load`} error={error} onRetry={refetch} />
      )}
    </div>
  )
}

function ClaimWithActions({ claim }: { claim: Claim }) {
  const { currentUser, managedCostCentreIds } = useWorkspace()
  const { decide, isDeciding } = useDecision()
  const [isConfirming, setIsConfirming] = useState(false)
  const actions = getAvailableActions(currentUser, claim, managedCostCentreIds)

  return (
    <>
      <ClaimSheet claim={claim} headingLevel="h2" />
      {actions.length > 0 && (
        <div className="mt-px flex flex-wrap gap-3 bg-sheet px-4 py-4 sm:px-7">
          {actions.includes('approve') && (
            <Link to={`/review/${claim.id}`} className={buttonStyles('primary')}>
              Review this claim
            </Link>
          )}
          {actions.includes('resubmit') && (
            <Link to={`/claims/${claim.id}/edit`} className={buttonStyles('primary')}>
              Edit and resubmit
            </Link>
          )}
          {actions.includes('withdraw') && (
            <Button variant="danger" isBusy={isDeciding} onClick={() => setIsConfirming(true)}>
              Withdraw
            </Button>
          )}
        </div>
      )}

      {isConfirming && (
        <Dialog title="Withdraw this claim?" onClose={() => setIsConfirming(false)}>
          <p>Nobody will review it and it cannot be reopened. You can send a new claim later.</p>
          <div className="mt-5 flex justify-end gap-3">
            <Button onClick={() => setIsConfirming(false)}>Keep it</Button>
            <Button
              variant="danger"
              onClick={() => {
                setIsConfirming(false)
                void decide(claim, 'withdraw')
              }}
            >
              Withdraw claim
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
