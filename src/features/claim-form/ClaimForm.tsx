import { zodResolver } from '@hookform/resolvers/zod'
import { nanoid } from '@reduxjs/toolkit'
import { useMemo, useRef, useState } from 'react'
import { FormProvider, useFieldArray, useForm } from 'react-hook-form'
import type { FieldPath } from 'react-hook-form'
import { toApiProblem } from '@/api/problem.ts'
import { Button } from '@/components/ui/Button.tsx'
import { Field, inputStyles } from '@/components/ui/Field.tsx'
import type { ClaimPayload } from '@/domain/schemas.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { useToday } from '@/hooks/useToday.ts'
import { createClaimSchema, createEmptyLine } from './claimFormSchema.ts'
import type { ClaimFormValues } from './claimFormSchema.ts'
import { ClaimPreview } from './ClaimPreview.tsx'
import { LineFields } from './LineFields.tsx'
import { readDraft, useDraftAutosave } from './useDraft.ts'

interface ClaimFormProps {
  initialValues: ClaimFormValues
  draftKey: string
  submitLabel: string
  /** Rejects with an API error when the server refuses. */
  onSubmit: (payload: ClaimPayload) => Promise<void>
}

export function ClaimForm({ initialValues, draftKey, submitLabel, onSubmit }: ClaimFormProps) {
  const { costCentres, exchangeRates, getCostCentrePath } = useWorkspace()
  const today = useToday()
  const [draft, setDraft] = useState(() => readDraft(draftKey))
  const linesHeadingRef = useRef<HTMLHeadingElement>(null)
  const schema = useMemo(() => createClaimSchema(exchangeRates, today), [exchangeRates, today])

  const form = useForm<ClaimFormValues, unknown, ClaimPayload>({
    resolver: zodResolver(schema),
    defaultValues: draft ?? initialValues,
    mode: 'onTouched', // Quiet until a field is left, then corrects itself on every keystroke.
  })
  const { control, register, handleSubmit, setError, reset, formState } = form
  const { errors, isSubmitting } = formState
  // keyName: our lines already have an `id`, and the default would overwrite it.
  const { fields, append, remove } = useFieldArray({ control, name: 'lines', keyName: 'rowKey' })
  const { savedAt, discardDraft } = useDraftAutosave(form, draftKey)

  const leafCostCentres = useMemo(
    () =>
      costCentres.filter((centre) => !costCentres.some((other) => other.parentId === centre.id)),
    [costCentres],
  )

  async function submit(payload: ClaimPayload) {
    try {
      await onSubmit(payload)
      discardDraft()
    } catch (error) {
      const problem = toApiProblem(error)
      if (problem.code === 'INVALID_FIELDS') {
        problem.fields.forEach(({ path, message }, position) =>
          setError(
            path as FieldPath<ClaimFormValues>,
            { message },
            { shouldFocus: position === 0 },
          ),
        )
      }
      setError('root', { message: `${problem.message} Your claim is still here.` })
    }
  }

  function startAgain() {
    discardDraft()
    setDraft(null)
    reset(initialValues)
  }

  const errorCount = countErrors(errors)

  return (
    <FormProvider {...form}>
      {draft && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 bg-canary-soft px-4 py-3 text-canary-ink">
          <p>We kept what you typed last time.</p>
          <Button
            variant="quiet"
            className="px-2 underline underline-offset-2"
            onClick={startAgain}
          >
            Start again
          </Button>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit(submit)}
        className="items-start gap-8 lg:grid lg:grid-cols-[1fr_20rem]"
      >
        <div className="bg-sheet p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" error={errors.title?.message}>
              {(props) => (
                <input
                  {...props}
                  {...register('title')}
                  autoComplete="off"
                  className={inputStyles}
                />
              )}
            </Field>
            <Field label="Cost centre" error={errors.costCentreId?.message}>
              {(props) => (
                <select {...props} {...register('costCentreId')} className={inputStyles}>
                  <option value="">Choose one</option>
                  {leafCostCentres.map((centre) => (
                    <option key={centre.id} value={centre.id}>
                      {getCostCentrePath(centre.id)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              label="Why was this needed?"
              className="sm:col-span-2"
              error={errors.purpose?.message}
            >
              {(props) => (
                <textarea
                  {...props}
                  {...register('purpose')}
                  rows={2}
                  className={`${inputStyles} py-2`}
                />
              )}
            </Field>
          </div>

          <h2 ref={linesHeadingRef} tabIndex={-1} className="sr-only">
            Expenses
          </h2>
          <div className="mt-6">
            {fields.map((field, index) => (
              <LineFields
                key={field.rowKey}
                index={index}
                today={today}
                canRemove={fields.length > 1}
                onRemove={() => {
                  remove(index)
                  // The button that had focus is gone. Without this, focus would fall back to the page top.
                  linesHeadingRef.current?.focus()
                }}
              />
            ))}
          </div>
          <Button
            onClick={() =>
              append(createEmptyLine(nanoid()), { focusName: `lines.${fields.length}.category` })
            }
          >
            Add another expense
          </Button>
        </div>

        <div className="mt-6 lg:mt-0">
          <ClaimPreview control={control} today={today} />
          <div className="bg-sheet px-5 pb-5">
            {(errors.root || errorCount > 0) && (
              <p role="alert" className="mb-3 font-medium text-pink-ink">
                {errors.root?.message ??
                  `${errorCount} ${errorCount === 1 ? 'field needs' : 'fields need'} another look.`}
              </p>
            )}
            <Button type="submit" variant="primary" isBusy={isSubmitting} className="w-full">
              {isSubmitting ? 'Sending…' : submitLabel}
            </Button>
            <p className="mt-2 text-sm text-ink-soft">
              {savedAt
                ? `Draft saved in this browser at ${savedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}.`
                : 'Your draft is saved in this browser as you type.'}
            </p>
          </div>
        </div>
      </form>
    </FormProvider>
  )
}

/** Error objects nest (lines → 2 → amount), so this walks down to every message. */
function countErrors(errors: object): number {
  if ('message' in errors && typeof errors.message === 'string') return 1
  return Object.entries(errors).reduce(
    (count, [key, value]) =>
      key !== 'root' && key !== 'ref' && typeof value === 'object' && value !== null
        ? count + countErrors(value)
        : count,
    0,
  )
}
