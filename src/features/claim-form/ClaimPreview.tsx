import { useDeferredValue, useMemo } from 'react'
import { useWatch } from 'react-hook-form'
import type { Control } from 'react-hook-form'
import { formatMoney, formatMoneyInText } from '@/domain/money.ts'
import { checkPolicy, getTotalPaise, needsFinanceApproval, POLICY } from '@/domain/policy.ts'
import type { ClaimPayload, LineItem } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { createLineSchema } from './claimFormSchema.ts'
import type { ClaimFormValues } from './claimFormSchema.ts'

interface ClaimPreviewProps {
  control: Control<ClaimFormValues, unknown, ClaimPayload>
  today: string
}

/**
 * The running total, policy check and approval route. It watches the form from its own component, so a
 * keystroke re-renders this panel and not the whole form.
 */
export function ClaimPreview({ control, today }: ClaimPreviewProps) {
  const { exchangeRates } = useWorkspace()
  // Typing stays the urgent work. React updates this panel right after, and skips states nobody would see.
  const lines = useDeferredValue(useWatch({ control, name: 'lines' }))
  const lineSchema = useMemo(() => createLineSchema(exchangeRates, today), [exchangeRates, today])

  const { completed, findings, totalPaise } = useMemo(() => {
    const parsed = lines.flatMap((line, index): { index: number; line: LineItem }[] => {
      const result = lineSchema.safeParse(line)
      return result.success ? [{ index, line: result.data }] : [] // Half-typed lines are simply not counted yet.
    })
    const items = parsed.map((entry) => entry.line)
    return {
      completed: parsed,
      totalPaise: getTotalPaise(items),
      findings: checkPolicy({ lines: items, submittedOn: today }),
    }
  }, [lines, lineSchema, today])

  const lineNumber = (lineId: string | null) =>
    (completed.find((entry) => entry.line.id === lineId)?.index ?? 0) + 1
  const goesToFinance = needsFinanceApproval({ totalPaise, findings })

  return (
    <aside aria-label="Summary" className="bg-sheet p-5 lg:sticky lg:top-22">
      <p className="text-ink-soft">Total</p>
      <p className="text-3xl font-semibold figures" data-testid="claim-total">
        {formatMoney(totalPaise)}
      </p>

      <h2 className="mt-5 font-semibold">Policy check</h2>
      <div aria-live="polite">
        {completed.length === 0 ? (
          <p className="text-sm text-ink-soft">
            Each expense is checked as soon as it is complete.
          </p>
        ) : findings.length === 0 ? (
          <p className="text-sm text-green-ink">No problems found.</p>
        ) : (
          <ul className="mt-1 space-y-1.5">
            {findings.map((finding) => (
              <li
                key={`${finding.ruleId}-${finding.lineId}`}
                className={`rounded-sm px-2 py-1.5 text-sm ${
                  finding.severity === 'violation'
                    ? 'bg-pink-soft text-pink-ink'
                    : 'bg-canary-soft text-canary-ink'
                }`}
              >
                <strong className="font-semibold">Expense {lineNumber(finding.lineId)}:</strong>{' '}
                {finding.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <h2 className="mt-5 font-semibold">Who approves it</h2>
      <p className="text-sm">
        {goesToFinance ? 'Your manager, then finance.' : 'Your manager.'}{' '}
        <span className="text-ink-soft">
          Finance also checks claims from {formatMoneyInText(POLICY.financeApprovalFromPaise)} and
          any with a problem.
        </span>
      </p>
    </aside>
  )
}
