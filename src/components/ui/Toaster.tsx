import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { cx } from './cx.ts'
import { selectToasts, toastDismissed } from './toastSlice.ts'
import type { Toast } from './toastSlice.ts'

const SUCCESS_VISIBLE_MS = 6_000

/** The live region is always on the page: screen readers only announce changes to a region they know. */
export function Toaster() {
  const toasts = useSelector(selectToasts)
  return (
    <div
      role="log"
      aria-label="Messages"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-20 z-30 flex flex-col items-end gap-2 md:bottom-4"
    >
      {toasts.map((toast) => (
        <ToastMessage key={toast.id} toast={toast} />
      ))}
    </div>
  )
}

function ToastMessage({ toast }: { toast: Toast }) {
  const dispatch = useDispatch()

  // Good news leaves by itself. Errors wait, because the reader may need to act on them.
  useEffect(() => {
    if (toast.tone === 'error') return
    const timer = setTimeout(() => dispatch(toastDismissed(toast.id)), SUCCESS_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [dispatch, toast.id, toast.tone])

  return (
    <div
      className={cx(
        'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border bg-sheet py-3 pr-2 pl-4 shadow-lg',
        toast.tone === 'error' ? 'border-pink-ink' : 'border-green-ink',
      )}
    >
      <div className="grow">
        <p
          className={cx(
            'font-semibold',
            toast.tone === 'error' ? 'text-pink-ink' : 'text-green-ink',
          )}
        >
          {toast.title}
        </p>
        {toast.detail && <p className="text-sm">{toast.detail}</p>}
      </div>
      <button
        type="button"
        onClick={() => dispatch(toastDismissed(toast.id))}
        className="rounded-sm px-2 text-sm font-medium text-ink-soft underline-offset-2 hover:underline"
      >
        Dismiss
      </button>
    </div>
  )
}
