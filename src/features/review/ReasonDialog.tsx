import { useState } from 'react'
import { Button } from '@/components/ui/Button.tsx'
import { Dialog } from '@/components/ui/Dialog.tsx'
import { Field, inputStyles } from '@/components/ui/Field.tsx'

export type ReasonAction = 'reject' | 'request_changes'

const COPY: Record<ReasonAction, { title: string; label: string; button: string }> = {
  reject: { title: 'Reject this claim', label: 'Why is it rejected?', button: 'Reject claim' },
  request_changes: {
    title: 'Request changes',
    label: 'What needs to change?',
    button: 'Send request',
  },
}

interface ReasonDialogProps {
  action: ReasonAction
  submitterName: string
  onConfirm: (reason: string) => void
  onClose: () => void
}

export function ReasonDialog({ action, submitterName, onConfirm, onClose }: ReasonDialogProps) {
  const [reason, setReason] = useState('')
  const [wasTried, setWasTried] = useState(false)
  const copy = COPY[action]
  const isEmpty = reason.trim() === ''

  return (
    <Dialog title={copy.title} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setWasTried(true)
          if (!isEmpty) onConfirm(reason.trim())
        }}
      >
        <Field
          label={copy.label}
          hint={`${submitterName} will see this.`}
          error={wasTried && isEmpty ? 'Write a reason first.' : undefined}
        >
          {(control) => (
            <textarea
              {...control}
              rows={4}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={`${inputStyles} py-2`}
            />
          )}
        </Field>
        <div className="mt-5 flex justify-end gap-3">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={action === 'reject' ? 'danger' : 'primary'}>
            {copy.button}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
