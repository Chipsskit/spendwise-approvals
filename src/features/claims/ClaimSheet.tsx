import type { Ref } from 'react'
import { StatusBadge } from '@/components/ui/StatusBadge.tsx'
import { formatDate, formatDateTime } from '@/domain/dates.ts'
import { CATEGORY_LABELS, EVENT_LABELS } from '@/domain/labels.ts'
import { formatMoney } from '@/domain/money.ts'
import type { AuditEvent, Claim, Finding, LineItem } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'

interface ClaimSheetProps {
  claim: Claim
  headingLevel: 'h1' | 'h2'
  headingRef?: Ref<HTMLHeadingElement>
}

/** One claim, drawn like a paper voucher. The detail page and the review screen both use it. */
export function ClaimSheet({ claim, headingLevel: Heading, headingRef }: ClaimSheetProps) {
  const { getUserName, getCostCentrePath } = useWorkspace()

  return (
    <article className="bg-sheet px-4 pt-8 pb-6 voucher-edge sm:px-7">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-ink-soft figures">{claim.id}</p>
          <Heading ref={headingRef} tabIndex={-1} className="text-2xl outline-none">
            {claim.title}
          </Heading>
        </div>
        <div className="sm:text-right">
          <p className="text-2xl font-semibold figures">{formatMoney(claim.totalPaise)}</p>
          <StatusBadge status={claim.status} />
        </div>
      </header>

      <p className="mt-3 max-w-prose">{claim.purpose}</p>

      <dl className="mt-4 grid gap-x-8 gap-y-2 border-y border-rule py-3 sm:grid-cols-3">
        <Detail term="Submitted by">{getUserName(claim.submitterId)}</Detail>
        <Detail term="Cost centre">{getCostCentrePath(claim.costCentreId)}</Detail>
        <Detail term="Submitted">{formatDate(claim.submittedAt)}</Detail>
      </dl>

      <LineTable lines={claim.lines} findings={claim.findings} />
      <History events={claim.history} />
    </article>
  )
}

function Detail({ term, children }: { term: string; children: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function LineTable({ lines, findings }: { lines: LineItem[]; findings: Finding[] }) {
  return (
    <table className="mt-4 w-full border-collapse">
      <caption className="sr-only">Expenses in this claim</caption>
      <thead>
        <tr className="border-b border-rule-strong text-left condensed">
          <th scope="col" className="py-2 pr-3 font-semibold">
            Expense
          </th>
          <th scope="col" className="w-28 py-2 pr-3 font-semibold max-sm:hidden">
            Date
          </th>
          <th scope="col" className="w-36 py-2 pr-3 font-semibold max-sm:hidden">
            Receipt
          </th>
          <th scope="col" className="w-32 py-2 text-right font-semibold">
            Amount
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <LineRow
            key={line.id}
            line={line}
            findings={findings.filter((finding) => finding.lineId === line.id)}
          />
        ))}
      </tbody>
    </table>
  )
}

function LineRow({ line, findings }: { line: LineItem; findings: Finding[] }) {
  const receipt = line.receipt?.name ?? (line.category === 'mileage' ? 'Not needed' : 'None')
  return (
    <tr className="border-b border-rule align-top">
      <td className="py-3 pr-3">
        <p className="font-medium">{line.description}</p>
        <p className="text-sm text-ink-soft">
          {CATEGORY_LABELS[line.category]}
          {describeExtras(line)}
        </p>
        <p className="text-sm text-ink-soft figures sm:hidden">
          {formatDate(line.date)}. Receipt: {receipt}
        </p>
        {findings.length > 0 && (
          <ul className="mt-2 space-y-1">
            {findings.map((finding) => (
              <li
                key={finding.ruleId}
                className={
                  finding.severity === 'violation'
                    ? 'rounded-sm bg-pink-soft px-2 py-1 text-sm text-pink-ink'
                    : 'rounded-sm bg-canary-soft px-2 py-1 text-sm text-canary-ink'
                }
              >
                <strong className="font-semibold">
                  {finding.severity === 'violation' ? 'Problem:' : 'Check:'}
                </strong>{' '}
                {finding.message}
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className="py-3 pr-3 whitespace-nowrap figures max-sm:hidden">{formatDate(line.date)}</td>
      <td className="truncate py-3 pr-3 text-sm max-sm:hidden">{receipt}</td>
      <td className="py-3 text-right whitespace-nowrap figures">
        {formatMoney(line.amountPaise)}
        {line.currency !== 'INR' && (
          <span className="block text-sm text-ink-soft">
            {formatMoney(line.amountMinor, line.currency)}
          </span>
        )}
      </td>
    </tr>
  )
}

/** TypeScript knows which fields exist inside each case, because LineItem is a discriminated union. */
function describeExtras(line: LineItem): string {
  switch (line.category) {
    case 'travel':
      return `, ${line.from} to ${line.to}`
    case 'lodging':
      return `, ${line.nights} ${line.nights === 1 ? 'night' : 'nights'}`
    case 'meals':
      return `, ${line.attendees} ${line.attendees === 1 ? 'person' : 'people'}`
    case 'mileage':
      return `, ${line.distanceKm} km`
    case 'software':
      return `, ${line.vendor}`
    case 'other':
      return ''
  }
}

function History({ events }: { events: AuditEvent[] }) {
  const { getUserName } = useWorkspace()
  return (
    <section className="mt-6">
      <h3 className="font-semibold">History</h3>
      <ol className="mt-2 space-y-2 border-l-2 border-rule pl-4">
        {events.map((event) => (
          <li key={event.id}>
            <p>
              <span className="font-medium">{getUserName(event.actorId)}</span>{' '}
              {describeEvent(event)}
              <time dateTime={event.at} className="ml-2 text-sm text-ink-soft figures">
                {formatDateTime(event.at)}
              </time>
            </p>
            {event.comment && (
              <p className="mt-1 max-w-prose rounded-sm bg-desk px-3 py-2">{event.comment}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

const describeEvent = (event: AuditEvent): string =>
  event.action === 'approve' && event.toStatus === 'pending_finance'
    ? 'approved and sent it to finance'
    : EVENT_LABELS[event.action]
