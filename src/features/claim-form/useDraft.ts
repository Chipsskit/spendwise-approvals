import { useEffect, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type { ClaimPayload } from '@/domain/schemas.ts'
import { claimDraftSchema } from './claimFormSchema.ts'
import type { ClaimFormValues } from './claimFormSchema.ts'
import { storage } from '@/storage.ts'

const SAVE_DELAY_MS = 500

export function readDraft(key: string): ClaimFormValues | null {
  try {
    const parsed = claimDraftSchema.safeParse(JSON.parse(storage.getItem(key) ?? 'null'))
    return parsed.success ? parsed.data : null
  } catch {
    return null // Not JSON. An unreadable draft must never stop the form from opening.
  }
}

/** Saves the form to this browser shortly after each change. Returns when it last did. */
export function useDraftAutosave(
  form: UseFormReturn<ClaimFormValues, unknown, ClaimPayload>,
  key: string,
): { savedAt: Date | null; discardDraft: () => void } {
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    // subscribe() reports changes without re-rendering the form, unlike watch() in the component body.
    const unsubscribe = form.subscribe({
      formState: { values: true, isDirty: true },
      callback: ({ values, isDirty }) => {
        clearTimeout(timer)
        if (!isDirty) return
        timer = setTimeout(() => {
          storage.setItem(key, JSON.stringify(values))
          setSavedAt(new Date())
        }, SAVE_DELAY_MS)
      },
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [form, key])

  return { savedAt, discardDraft: () => storage.removeItem(key) }
}
