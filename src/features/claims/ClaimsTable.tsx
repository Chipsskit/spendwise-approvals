import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { memo, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { ClaimFilters } from '@/api/api.ts'
import { cx } from '@/components/ui/cx.ts'
import { StatusBadge } from '@/components/ui/StatusBadge.tsx'
import { formatDate } from '@/domain/dates.ts'
import { formatMoney } from '@/domain/money.ts'
import type { ClaimSummary } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'

const ROW_HEIGHT = 60

type SortKey = ClaimFilters['sort']

interface ClaimsTableProps {
  claims: readonly ClaimSummary[]
  sort: SortKey
  direction: ClaimFilters['direction']
  onSort: (sort: SortKey, direction: ClaimFilters['direction']) => void
}

/**
 * Draws only the rows near the screen. It is still a real <table>: two empty rows above and below stand in
 * for the height of everything not drawn, so the scrollbar is right and screen readers keep table navigation.
 */
export function ClaimsTable({ claims, sort, direction, onSort }: ClaimsTableProps) {
  const bodyRef = useRef<HTMLTableSectionElement>(null)
  const [offsetTop, setOffsetTop] = useState(0)

  // Layout, not a normal effect: the position is needed before the browser paints the first rows.
  useLayoutEffect(() => {
    if (bodyRef.current) setOffsetTop(bodyRef.current.getBoundingClientRect().top + window.scrollY)
  }, [])

  const virtualizer = useWindowVirtualizer({
    count: claims.length,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    scrollMargin: offsetTop,
  })

  const rows = virtualizer.getVirtualItems()
  const spaceAbove = (rows[0]?.start ?? offsetTop) - offsetTop
  const spaceBelow = virtualizer.getTotalSize() - ((rows.at(-1)?.end ?? offsetTop) - offsetTop)

  const sortProps = (key: SortKey) => ({
    isActive: sort === key,
    direction,
    // The first click on a new column picks the useful order: newest, largest, or A to Z.
    onClick: () =>
      onSort(key, sort === key ? flip(direction) : key === 'submitter' ? 'asc' : 'desc'),
  })

  return (
    <table
      className="w-full table-fixed border-collapse bg-sheet"
      aria-rowcount={claims.length + 1}
    >
      <caption className="sr-only">
        Expense claims. Column headings with buttons can be sorted.
      </caption>
      <thead className="sticky top-16 z-10 bg-sheet shadow-[0_1px_var(--rule-strong)]">
        <tr>
          <HeaderCell>Claim</HeaderCell>
          <HeaderCell className="w-44 max-lg:hidden" sort={sortProps('submitter')}>
            Submitted by
          </HeaderCell>
          <HeaderCell className="w-40 max-lg:hidden">Cost centre</HeaderCell>
          <HeaderCell className="w-32 max-md:hidden" sort={sortProps('submittedAt')}>
            Submitted
          </HeaderCell>
          <HeaderCell className="w-44 max-md:hidden">Status</HeaderCell>
          <HeaderCell className="w-32 text-right sm:w-36" sort={sortProps('totalPaise')}>
            Amount
          </HeaderCell>
        </tr>
      </thead>
      <tbody ref={bodyRef}>
        <SpacerRow height={spaceAbove} />
        {rows.map((row) => {
          const claim = claims[row.index]
          return claim && <ClaimRow key={claim.id} claim={claim} rowIndex={row.index + 2} />
        })}
        <SpacerRow height={spaceBelow} />
      </tbody>
    </table>
  )
}

const flip = (direction: ClaimFilters['direction']) => (direction === 'asc' ? 'desc' : 'asc')

const SpacerRow = ({ height }: { height: number }) =>
  height > 0 && (
    <tr aria-hidden>
      {/* No colSpan: it would force six columns on phones, where only two are shown. */}
      <td style={{ height, padding: 0 }} />
    </tr>
  )

interface HeaderCellProps {
  children: string
  className?: string
  sort?: { isActive: boolean; direction: 'asc' | 'desc'; onClick: () => void }
}

function HeaderCell({ children, className, sort }: HeaderCellProps) {
  const ariaSort = sort?.isActive
    ? sort.direction === 'asc'
      ? 'ascending'
      : 'descending'
    : undefined
  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={cx('px-3 py-2.5 text-left font-semibold condensed', className)}
    >
      {sort ? (
        <button
          type="button"
          onClick={sort.onClick}
          className="rounded-sm font-semibold underline-offset-4 hover:underline"
        >
          {children}
          <span aria-hidden className={cx('ml-1 inline-block', !sort.isActive && 'opacity-40')}>
            {sort.isActive ? (sort.direction === 'asc' ? '▲' : '▼') : '▽'}
          </span>
        </button>
      ) : (
        children
      )}
    </th>
  )
}

/** `memo` matters here: scrolling re-renders the table many times a second, but its rows do not change. */
const ClaimRow = memo(function ClaimRow({
  claim,
  rowIndex,
}: {
  claim: ClaimSummary
  rowIndex: number
}) {
  const { getUserName, getCostCentreName } = useWorkspace()
  const submitter = getUserName(claim.submitterId)

  return (
    <tr
      aria-rowindex={rowIndex}
      style={{ height: ROW_HEIGHT }}
      className="relative border-b border-rule hover:bg-canary-soft"
    >
      <td className="px-3">
        {/* The link's ::after covers the whole row, so the row is clickable without a click handler on <tr>. */}
        <Link
          to={`/claims/${claim.id}`}
          className="block truncate font-medium underline-offset-2 after:absolute after:inset-0 hover:underline"
        >
          {claim.title}
        </Link>
        <span className="flex gap-2 truncate text-sm text-ink-soft figures">
          {claim.id}
          <span className="truncate lg:hidden">{submitter}</span>
          {claim.findingCount > 0 && <FlagCount count={claim.findingCount} />}
        </span>
      </td>
      <td className="truncate px-3 max-lg:hidden">{submitter}</td>
      <td className="truncate px-3 max-lg:hidden">{getCostCentreName(claim.costCentreId)}</td>
      <td className="px-3 whitespace-nowrap figures max-md:hidden">
        {formatDate(claim.submittedAt)}
      </td>
      <td className="px-3 max-md:hidden">
        <StatusBadge status={claim.status} />
      </td>
      <td className="px-3 text-right font-medium whitespace-nowrap figures">
        {formatMoney(claim.totalPaise)}
        <span className="block md:hidden">
          <StatusBadge status={claim.status} />
        </span>
      </td>
    </tr>
  )
})

export function FlagCount({ count }: { count: number }) {
  return (
    <span className="font-medium whitespace-nowrap text-pink-ink">
      {count} {count === 1 ? 'flag' : 'flags'}
    </span>
  )
}
