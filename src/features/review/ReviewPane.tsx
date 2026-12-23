import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button.tsx'
import type { Claim } from '@/domain/schemas.ts'
import { checkPermission, getNextStatus } from '@/domain/workflow.ts'
import { ClaimSheet } from '@/features/claims/ClaimSheet.tsx'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { useHotkeys } from '@/hooks/useHotkeys.ts'
import { BudgetImpactPanel } from './BudgetImpactPanel.tsx'
import { ReasonDialog } from './ReasonDialog.tsx'
import type { ReasonAction } from './ReasonDialog.tsx'
import { useDecision } from './useDecision.ts'

interface ReviewPaneProps {
  claim: Claim
  areShortcutsOn: boolean
  /** Runs as soon as a decision is sent, before the answer arrives. */
  onDecided: () => void
  onReady: () => void
}

export function ReviewPane({ claim, areShortcutsOn, onDecided, onReady }: ReviewPaneProps) {
  const { currentUser, managedCostCentreIds, getUserName } = useWorkspace()
  const { decide } = useDecision()
  const [reasonFor, setReasonFor] = useState<ReasonAction | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Moving to another claim replaces this whole pane. Focus goes to its title, so it is read out.
  const whenShown = useEffectEvent(() => {
    headingRef.current?.focus({ preventScroll: true })
    onReady()
  })
  useEffect(() => whenShown(), [])

  const permission = checkPermission(currentUser, 'approve', claim, managedCostCentreIds)
  const goesToFinance = getNextStatus(claim, 'approve') === 'pending_finance'

  function approve() {
    void decide(claim, 'approve')
    onDecided()
  }

  useHotkeys(
    { a: approve, c: () => setReasonFor('request_changes'), r: () => setReasonFor('reject') },
    areShortcutsOn && permission.allowed,
  )

  return (
    <>
      <ClaimSheet claim={claim} headingLevel="h2" headingRef={headingRef} />

      {permission.allowed ? (
        <div className="sticky bottom-16 mt-px border-t border-rule-strong bg-sheet px-4 py-4 sm:px-7 md:bottom-0">
          <BudgetImpactPanel claim={claim} />
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="primary" onClick={approve}>
              {goesToFinance ? 'Approve and send to finance' : 'Approve'}
            </Button>
            <Button onClick={() => setReasonFor('request_changes')}>Request changes</Button>
            <Button variant="danger" onClick={() => setReasonFor('reject')}>
              Reject
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-px bg-sheet px-4 py-4 text-ink-soft sm:px-7">{permission.reason}</p>
      )}

      {reasonFor && (
        <ReasonDialog
          action={reasonFor}
          submitterName={getUserName(claim.submitterId)}
          onClose={() => setReasonFor(null)}
          onConfirm={(reason) => {
            setReasonFor(null)
            void decide(claim, reasonFor, reason)
            onDecided()
          }}
        />
      )}
    </>
  )
}
