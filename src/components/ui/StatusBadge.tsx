import { STATUS_LABELS } from '@/domain/labels.ts'
import type { ClaimStatus } from '@/domain/schemas.ts'
import { cx } from './cx.ts'

const STYLES: Record<ClaimStatus, string> = {
  pending_manager: 'bg-canary-soft text-canary-ink',
  pending_finance: 'bg-blue-soft text-carbon-strong',
  changes_requested: 'bg-pink-soft text-pink-ink',
  approved: 'bg-green-soft text-green-ink',
  rejected: 'bg-pink-soft text-pink-ink',
  withdrawn: 'bg-desk text-ink-soft',
}

/** The words carry the meaning. Colour only helps the eye, so nothing is lost without it. */
export function StatusBadge({ status }: { status: ClaimStatus }) {
  return (
    <span
      className={cx(
        'inline-block rounded-sm px-2 py-0.5 text-sm font-medium whitespace-nowrap condensed',
        STYLES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}
