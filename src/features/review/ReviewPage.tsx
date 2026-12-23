import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useGetClaimQuery, useGetReviewQueueQuery, usePrefetch } from '@/api/api.ts'
import { Button } from '@/components/ui/Button.tsx'
import { cx } from '@/components/ui/cx.ts'
import { EmptyState, Loading, QueryError } from '@/components/ui/feedback.tsx'
import { PageHeading } from '@/components/ui/PageHeading.tsx'
import { daysBetween, toIsoDate } from '@/domain/dates.ts'
import { formatMoney } from '@/domain/money.ts'
import type { ClaimSummary } from '@/domain/schemas.ts'
import { FlagCount } from '@/features/claims/ClaimsTable.tsx'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { useHotkeys } from '@/hooks/useHotkeys.ts'
import { useToday } from '@/hooks/useToday.ts'
import { ReviewPane } from './ReviewPane.tsx'
import { ShortcutHelp, useShortcutSetting } from './ShortcutHelp.tsx'

export function ReviewPage() {
  const { currentUser } = useWorkspace()
  const { claimId } = useParams()
  const navigate = useNavigate()
  const prefetchClaim = usePrefetch('getClaim')
  const [areShortcutsOn, setShortcutsOn] = useShortcutSetting()
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const {
    data: queue,
    error,
    refetch,
  } = useGetReviewQueueQuery(undefined, { refetchOnMountOrArgChange: 30 })

  const index = queue?.findIndex((claim) => claim.id === claimId) ?? -1
  const next = queue?.[index + 1]
  const previous = index > 0 ? queue?.[index - 1] : undefined

  const open = (claim: ClaimSummary | undefined) => {
    if (claim) void navigate(`/review/${claim.id}`, { preventScrollReset: true })
  }

  useHotkeys(
    { j: () => open(next), k: () => open(previous), '?': () => setIsHelpOpen(true) },
    areShortcutsOn,
  )

  if (currentUser.role === 'employee') return <Navigate to="/claims" replace />

  /** Called as a decision is sent, so the next claim is on screen before the server has answered. */
  const openAfterDecision = () => {
    const following = next ?? previous
    void navigate(following ? `/review/${following.id}` : '/review', { replace: true })
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeading title="Review" />
        <Button variant="quiet" className="max-md:hidden" onClick={() => setIsHelpOpen(true)}>
          Keyboard shortcuts
        </Button>
      </div>

      {error ? (
        <div className="mt-5">
          <QueryError title="The review list did not load" error={error} onRetry={refetch} />
        </div>
      ) : !queue ? (
        <div className="mt-5">
          <Loading label="Loading claims to review" />
        </div>
      ) : queue.length === 0 && !claimId ? (
        <div className="mt-5">
          <EmptyState title="Nothing to review">
            <p>New claims appear here as soon as they need your decision.</p>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-5 items-start gap-6 lg:grid lg:grid-cols-[21rem_1fr]">
          {/* On a phone the list and the claim take turns. The URL decides which one shows. */}
          <QueueList
            queue={queue}
            selectedId={claimId}
            className={claimId ? 'max-lg:hidden' : undefined}
          />
          <div className={cx('min-w-0', !claimId && 'max-lg:hidden')}>
            {claimId ? (
              <>
                <Link
                  to="/review"
                  className="mb-3 inline-block font-medium underline underline-offset-2 lg:hidden"
                >
                  Back to the list
                </Link>
                <SelectedClaim
                  key={claimId}
                  claimId={claimId}
                  areShortcutsOn={areShortcutsOn}
                  onDecided={openAfterDecision}
                  onReady={() => next && prefetchClaim(next.id)}
                />
              </>
            ) : (
              <EmptyState title="Choose a claim to start">
                <p>The oldest is at the top.</p>
                <Button variant="primary" className="mt-4" onClick={() => open(queue[0])}>
                  Start with the oldest
                </Button>
              </EmptyState>
            )}
          </div>
        </div>
      )}

      {isHelpOpen && (
        <ShortcutHelp
          isOn={areShortcutsOn}
          onToggle={setShortcutsOn}
          onClose={() => setIsHelpOpen(false)}
        />
      )}
    </>
  )
}

interface SelectedClaimProps {
  claimId: string
  areShortcutsOn: boolean
  onDecided: () => void
  onReady: () => void
}

function SelectedClaim({ claimId, areShortcutsOn, onDecided, onReady }: SelectedClaimProps) {
  const { data: claim, error, refetch } = useGetClaimQuery(claimId)
  if (claim) {
    return (
      <ReviewPane
        claim={claim}
        areShortcutsOn={areShortcutsOn}
        onDecided={onDecided}
        onReady={onReady}
      />
    )
  }
  if (error) return <QueryError title={`${claimId} did not load`} error={error} onRetry={refetch} />
  return <Loading label={`Loading ${claimId}`} />
}

interface QueueListProps {
  queue: readonly ClaimSummary[]
  selectedId: string | undefined
  className?: string
}

function QueueList({ queue, selectedId, className }: QueueListProps) {
  const { getUserName } = useWorkspace()
  const today = useToday()

  return (
    <nav
      aria-label="Claims to review"
      className={cx(
        'bg-sheet lg:sticky lg:top-22 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto',
        className,
      )}
    >
      <ul>
        {queue.map((claim) => {
          const isSelected = claim.id === selectedId
          const waited = daysBetween(toIsoDate(new Date(claim.submittedAt)), today)
          return (
            <li key={claim.id} className="border-b border-rule">
              <Link
                to={`/review/${claim.id}`}
                preventScrollReset
                aria-current={isSelected || undefined}
                // Keeps the selected row in view when J and K move past the edge of the list.
                ref={(element) => {
                  if (isSelected) element?.scrollIntoView?.({ block: 'nearest' })
                }}
                className={cx(
                  'block px-4 py-3 -outline-offset-2',
                  isSelected ? 'bg-canary text-canary-ink' : 'hover:bg-canary-soft',
                )}
              >
                <span className="flex justify-between gap-3 font-medium">
                  <span className="truncate">{claim.title}</span>
                  <span className="figures">{formatMoney(claim.totalPaise)}</span>
                </span>
                <span
                  className={cx(
                    'flex justify-between gap-3 text-sm figures',
                    !isSelected && 'text-ink-soft',
                  )}
                >
                  <span className="truncate">{getUserName(claim.submitterId)}</span>
                  <span className="whitespace-nowrap">
                    {claim.findingCount > 0 && <FlagCount count={claim.findingCount} />}{' '}
                    {waited === 0 ? 'Today' : `${waited} ${waited === 1 ? 'day' : 'days'}`}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
