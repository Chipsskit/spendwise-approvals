import { useFormContext, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/Button.tsx'
import { Field, inputStyles } from '@/components/ui/Field.tsx'
import { CATEGORY_LABELS } from '@/domain/labels.ts'
import { CURRENCIES, formatMoneyInText } from '@/domain/money.ts'
import { POLICY } from '@/domain/policy.ts'
import { CATEGORIES } from '@/domain/schemas.ts'
import type { ClaimPayload } from '@/domain/schemas.ts'
import type { ClaimFormValues, LineFormValues } from './claimFormSchema.ts'
import { ReceiptInput } from './ReceiptInput.tsx'

interface LineFieldsProps {
  index: number
  today: string
  canRemove: boolean
  onRemove: () => void
}

export function LineFields({ index, today, canRemove, onRemove }: LineFieldsProps) {
  const { control, register, formState } = useFormContext<ClaimFormValues, unknown, ClaimPayload>()
  const errors = formState.errors.lines?.[index]
  // Subscribes to this one field, so typing in the description does not re-render the category logic.
  const category = useWatch({ control, name: `lines.${index}.category` })
  const isMileage = category === 'mileage'

  /** A labelled text input that is wired to the form and shows its own error. */
  const textField = (
    name: Exclude<keyof LineFormValues, 'id' | 'receipt'>,
    label: string,
    options: {
      className?: string
      hint?: string
      inputMode?: 'numeric' | 'decimal'
      type?: 'date'
    } = {},
  ) => (
    <Field
      label={label}
      hint={options.hint}
      error={errors?.[name]?.message}
      className={options.className}
    >
      {(controlProps) => (
        <input
          {...controlProps}
          {...register(`lines.${index}.${name}`)}
          type={options.type ?? 'text'}
          max={options.type === 'date' ? today : undefined}
          inputMode={options.inputMode}
          autoComplete="off"
          className={inputStyles}
        />
      )}
    </Field>
  )

  return (
    <fieldset className="border-t border-rule-strong pt-4 pb-6">
      <legend className="float-left text-lg font-semibold">Expense {index + 1}</legend>
      {canRemove && (
        <Button
          variant="quiet"
          className="float-right px-2 underline underline-offset-2"
          onClick={onRemove}
          aria-label={`Remove expense ${index + 1}`}
        >
          Remove
        </Button>
      )}

      <div className="clear-both grid gap-4 pt-3 sm:grid-cols-6">
        <Field label="Type" className="sm:col-span-2" error={errors?.category?.message}>
          {(controlProps) => (
            <select
              {...controlProps}
              {...register(`lines.${index}.category`)}
              className={inputStyles}
            >
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {CATEGORY_LABELS[option]}
                </option>
              ))}
            </select>
          )}
        </Field>
        {textField('date', 'Date', { type: 'date', className: 'sm:col-span-2' })}
        {textField('description', 'What was it?', { className: 'sm:col-span-2' })}

        {category === 'travel' && (
          <>
            {textField('from', 'From', { className: 'sm:col-span-3' })}
            {textField('to', 'To', { className: 'sm:col-span-3' })}
          </>
        )}
        {category === 'lodging' &&
          textField('nights', 'Nights', { inputMode: 'numeric', className: 'sm:col-span-2' })}
        {category === 'meals' &&
          textField('attendees', 'People', { inputMode: 'numeric', className: 'sm:col-span-2' })}
        {category === 'software' &&
          textField('vendor', 'Bought from', { className: 'sm:col-span-2' })}
        {isMileage &&
          textField('distanceKm', 'Distance in km', {
            inputMode: 'numeric',
            hint: `Paid at ${formatMoneyInText(POLICY.mileageRatePerKmPaise)} per km.`,
            className: 'sm:col-span-3',
          })}

        {!isMileage && (
          <>
            <Field label="Currency" className="sm:col-span-2 sm:col-start-1">
              {(controlProps) => (
                <select
                  {...controlProps}
                  {...register(`lines.${index}.currency`)}
                  className={inputStyles}
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              )}
            </Field>
            {textField('amount', 'Amount', { inputMode: 'decimal', className: 'sm:col-span-2' })}
            <div className="sm:col-span-2">
              <ReceiptInput control={control} index={index} />
            </div>
          </>
        )}
      </div>
    </fieldset>
  )
}
