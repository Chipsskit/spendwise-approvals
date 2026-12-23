import { useEffect } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { buttonStyles } from '@/components/ui/buttonStyles.ts'
import { EmptyState } from '@/components/ui/feedback.tsx'
import { PageHeading } from '@/components/ui/PageHeading.tsx'

/**
 * The error boundary for a route. A crash in one page shows this in place of that page only: the header
 * keeps working, so the visitor can go somewhere else.
 */
export function ErrorPage() {
  const error = useRouteError()
  useEffect(() => {
    if (!isRouteErrorResponse(error)) console.error(error) // The place to call an error-reporting service.
  }, [error])

  return (
    <>
      <PageHeading title="This page stopped working" />
      <p className="mt-2 mb-6 max-w-prose">
        Your saved claims are safe. Reload the page, or go back to the start.
      </p>
      <a href="/" className={buttonStyles('primary')}>
        Back to the start
      </a>
    </>
  )
}

export function NotFoundPage() {
  return (
    <>
      <PageHeading title="Page not found" className="sr-only" />
      <EmptyState title="There is nothing at this address">
        <p className="mb-4">The link may be old or mistyped.</p>
        <Link to="/" className={buttonStyles('primary')}>
          Back to the start
        </Link>
      </EmptyState>
    </>
  )
}
