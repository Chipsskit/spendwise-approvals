import { useId, useState } from 'react'
import { useController } from 'react-hook-form'
import type { Control } from 'react-hook-form'
import { Button } from '@/components/ui/Button.tsx'
import { buttonStyles } from '@/components/ui/buttonStyles.ts'
import type { ClaimPayload } from '@/domain/schemas.ts'
import type { ClaimFormValues } from './claimFormSchema.ts'

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

interface ReceiptInputProps {
  control: Control<ClaimFormValues, unknown, ClaimPayload>
  index: number
}

/**
 * A browser never lets code set the value of a file input, so it cannot be registered like a text field.
 * useController keeps the part the claim needs (name and size) in the form, and the raw input stays uncontrolled.
 */
export function ReceiptInput({ control, index }: ReceiptInputProps) {
  const id = useId()
  const { field } = useController({ control, name: `lines.${index}.receipt` })
  const [error, setError] = useState<string | null>(null)

  function choose(file: File | undefined) {
    if (!file) return
    if (!ACCEPTED_TYPES.includes(file.type)) return setError('Use a PDF, JPG or PNG file.')
    if (file.size > MAX_BYTES) return setError('That file is over 5 MB. Use a smaller one.')
    setError(null)
    field.onChange({ name: file.name, sizeBytes: file.size })
  }

  return (
    <div>
      <p className="font-medium" id={`${id}-label`}>
        Receipt
      </p>
      {field.value ? (
        <div className="mt-1 flex min-h-10 items-center gap-3">
          <span className="truncate">{field.value.name}</span>
          <Button
            variant="quiet"
            className="px-2 underline underline-offset-2"
            onClick={() => field.onChange(null)}
            aria-label={`Remove ${field.value.name}`}
          >
            Remove
          </Button>
        </div>
      ) : (
        <div className="mt-1 has-focus-visible:rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-carbon">
          <label
            htmlFor={id}
            className={buttonStyles('secondary', 'w-full cursor-pointer sm:w-auto')}
          >
            Attach a file
          </label>
          <input
            id={id}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            aria-labelledby={`${id}-label`}
            aria-describedby={error ? `${id}-error` : undefined}
            className="sr-only"
            onChange={(event) => choose(event.target.files?.[0])}
          />
        </div>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-pink-ink">
          {error}
        </p>
      )}
    </div>
  )
}
