import { useState } from 'react'
import { storage } from '@/storage.ts'

const STORAGE_KEY = 'spendwise.notice'

/** Tells a first-time visitor what they are looking at and what is worth trying. Shown until dismissed. */
export function DemoNotice() {
  const [isOpen, setIsOpen] = useState(() => storage.getItem(STORAGE_KEY) !== 'closed')
  if (!isOpen) return null

  function close() {
    storage.setItem(STORAGE_KEY, 'closed')
    setIsOpen(false)
  }

  return (
    <section
      aria-label="About this demo"
      className="mb-6 flex items-start justify-between gap-4 bg-canary-soft px-4 py-3 text-canary-ink"
    >
      <p>
        <strong className="font-semibold">This is a demo with invented data.</strong> Change
        “Viewing as” to see each role, or choose “Break it” to see how the app handles a slow or
        failing server.
      </p>
      <button
        type="button"
        onClick={close}
        className="rounded-sm font-medium underline underline-offset-2"
      >
        Dismiss
      </button>
    </section>
  )
}
