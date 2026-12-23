import { useDispatch } from 'react-redux'
import { useDecideClaimMutation } from '@/api/api.ts'
import type { Decision } from '@/api/api.ts'
import { toApiProblem } from '@/api/problem.ts'
import { toastShown } from '@/components/ui/toastSlice.ts'
import type { Claim } from '@/domain/schemas.ts'

const PAST_TENSE: Record<Decision['action'], string> = {
  approve: 'approved',
  reject: 'rejected',
  request_changes: 'sent back for changes',
  withdraw: 'withdrawn',
}

/** Sends a decision and reports the outcome. The optimistic part is in the API slice. */
export function useDecision() {
  const [decideClaim, { isLoading }] = useDecideClaimMutation()
  const dispatch = useDispatch()

  async function decide(claim: Claim, action: Decision['action'], comment: string | null = null) {
    try {
      const updated = await decideClaim({
        claimId: claim.id,
        action,
        comment,
        version: claim.version,
      }).unwrap()
      const detail =
        updated.status === 'pending_finance'
          ? 'It now needs a second approval from finance.'
          : claim.title
      dispatch(toastShown({ tone: 'success', title: `${claim.id} ${PAST_TENSE[action]}`, detail }))
      return true
    } catch (error) {
      const problem = toApiProblem(error)
      dispatch(
        toastShown({
          tone: 'error',
          title: `${claim.id} was not ${PAST_TENSE[action]}`,
          detail:
            problem.code === 'VERSION_CONFLICT'
              ? `${problem.changedBy} acted on it first. The list now shows the latest version.`
              : `${problem.message} The claim is back in your list.`,
        }),
      )
      return false
    }
  }

  return { decide, isDeciding: isLoading }
}
