import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * The browser's own <dialog>. showModal() gives us the focus trap, Escape to close, an inert page behind,
 * and focus returned to the button that opened it. Render it only while it should be open.
 */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // A layout effect, because its cleanup runs before React removes the element. With useEffect the dialog
  // is already gone by then, close() does nothing, and focus falls back to the top of the page.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault() // React decides when it closes, so state and screen stay in step.
        onClose()
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-md border border-rule bg-sheet p-6 text-ink"
    >
      <h2 id={titleId} className="mb-4 text-xl">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
