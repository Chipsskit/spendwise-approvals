import { useDispatch } from 'react-redux'
import { Link, useNavigate, useParams } from 'react-router'
import { useGetClaimQuery, useResubmitClaimMutation } from '@/api/api.ts'
import { buttonStyles } from '@/components/ui/buttonStyles.ts'
import { EmptyState, Loading, QueryError } from '@/components/ui/feedback.tsx'
import { PageHeading } from '@/components/ui/PageHeading.tsx'
import { toastShown } from '@/components/ui/toastSlice.ts'
import type { Claim } from '@/domain/schemas.ts'
import { checkPermission } from '@/domain/workflow.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { ClaimForm } from './ClaimForm.tsx'
import { toFormValues } from './claimFormSchema.ts'

export function EditClaimPage() {
  const { claimId = '' } = useParams()
  const { currentUser, managedCostCentreIds } = useWorkspace()
  const { data: claim, error, refetch } = useGetClaimQuery(claimId)
  const permission = claim && checkPermission(currentUser, 'resubmit', claim, managedCostCentreIds)

  return (
    <>
      <PageHeading title={`Edit ${claimId}`} className="mb-5 text-3xl outline-none" />
      {error ? (
        <QueryError title={`${claimId} did not load`} error={error} onRetry={refetch} />
      ) : !claim || !permission ? (
        <Loading label={`Loading ${claimId}`} />
      ) : permission.allowed ? (
        <EditClaimForm claim={claim} />
      ) : (
        <EmptyState title="This claim cannot be edited">
          <p className="mb-4">{permission.reason}</p>
          <Link to={`/claims/${claimId}`} className={buttonStyles()}>
            Open the claim
          </Link>
        </EmptyState>
      )}
    </>
  )
}

function EditClaimForm({ claim }: { claim: Claim }) {
  const [resubmitClaim] = useResubmitClaimMutation()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const request = claim.history.findLast((event) => event.action === 'request_changes')

  return (
    <>
      {request?.comment && (
        <p className="mb-5 border-l-4 border-pink-ink bg-sheet px-4 py-3">
          <strong className="font-semibold">What to change:</strong> {request.comment}
        </p>
      )}
      <ClaimForm
        initialValues={toFormValues(claim)}
        draftKey={`spendwise.draft.${claim.submitterId}.${claim.id}.v${claim.version}`}
        submitLabel="Resubmit claim"
        onSubmit={async (payload) => {
          await resubmitClaim({ id: claim.id, version: claim.version, payload }).unwrap()
          dispatch(
            toastShown({ tone: 'success', title: `${claim.id} resubmitted`, detail: claim.title }),
          )
          void navigate(`/claims/${claim.id}`)
        }}
      />
    </>
  )
}
