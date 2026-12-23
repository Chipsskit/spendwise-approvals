import { useEffect, useEffectEvent, useRef } from 'react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'

interface PageHeadingProps {
  /** Used for the browser tab. */
  title: string
  children?: ReactNode
  className?: string
}

/**
 * Sets the tab title and, after an in-app navigation, moves focus to the heading. A single-page app does
 * not reload, so without this a screen-reader user would hear nothing when the screen changes.
 */
export function PageHeading({ title, children, className }: PageHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null)
  const isFirstPage = useLocation().key === 'default'

  // An Effect Event, because this must run when the page appears and not when its filters change the URL.
  const focusAfterNavigation = useEffectEvent(() => {
    if (!isFirstPage) ref.current?.focus({ preventScroll: true })
  })

  useEffect(() => {
    document.title = `${title} | SpendWise`
  }, [title])

  useEffect(() => focusAfterNavigation(), [])

  return (
    <h1 ref={ref} tabIndex={-1} className={className ?? 'text-3xl outline-none'}>
      {children ?? title}
    </h1>
  )
}
