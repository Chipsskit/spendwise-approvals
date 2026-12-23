import { nanoid } from '@reduxjs/toolkit'
import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router'
import { useCreateClaimMutation } from '@/api/api.ts'
import { PageHeading } from '@/components/ui/PageHeading.tsx'
import { toastShown } from '@/components/ui/toastSlice.ts'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { ClaimForm } from './ClaimForm.tsx'
import { createEmptyLine } from './claimFormSchema.ts'
import type { ClaimFormValues } from './claimFormSchema.ts'

export function NewClaimPage() {
  const { currentUser, costCentres } = useWorkspace()
  const [createClaim] = useCreateClaimMutation()
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const [initialValues] = useState<ClaimFormValues>(() => ({
    title: '',
    purpose: '',
    // Managers sit above the lowest level, and only the lowest level holds a budget.
    costCentreId: costCentres.some((centre) => centre.parentId === currentUser.costCentreId)
      ? ''
      : currentUser.costCentreId,
    lines: [createEmptyLine(nanoid())],
  }))

  return (
    <>
      <PageHeading title="New claim" className="mb-5 text-3xl outline-none" />
      <ClaimForm
        initialValues={initialValues}
        draftKey={`spendwise.draft.${currentUser.id}.new`}
        submitLabel="Submit claim"
        onSubmit={async (payload) => {
          const claim = await createClaim(payload).unwrap()
          dispatch(
            toastShown({ tone: 'success', title: `${claim.id} submitted`, detail: claim.title }),
          )
          void navigate(`/claims/${claim.id}`)
        }}
      />
    </>
  )
}
