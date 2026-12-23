import type { ReactNode } from 'react'
import { toApiProblem } from '@/api/problem.ts'
import { Button } from './Button.tsx'
import { cx } from './cx.ts'

/** Loading, empty and error states. Every screen uses these three, so none is forgotten. */

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-sm bg-rule', className)} />
}

export function Loading({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <output className="block">
      <span className="sr-only">{label}</span>
      {children ?? <Skeleton className="h-64" />}
    </output>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-rule-strong px-6 py-14 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-ink-soft">{children}</div>}
    </div>
  )
}

interface QueryErrorProps {
  title: string
  error: unknown
  onRetry: () => void
}

export function QueryError({ title, error, onRetry }: QueryErrorProps) {
  return (
    <div role="alert" className="rounded-md bg-pink-soft px-6 py-8">
      <p className="text-lg font-semibold text-pink-ink">{title}</p>
      <p className="mt-1 mb-4">{toApiProblem(error).message}</p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  )
}
