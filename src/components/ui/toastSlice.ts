import { createSlice, nanoid } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

export interface Toast {
  id: string
  tone: 'success' | 'error'
  title: string
  detail?: string
}

/** Messages come from many screens and outlive them (submit, then leave the page), so they are global. */
export const toastSlice = createSlice({
  name: 'toasts',
  initialState: [] as Toast[],
  reducers: {
    toastShown: {
      prepare: (toast: Omit<Toast, 'id'>) => ({ payload: { ...toast, id: nanoid() } }),
      reducer: (state, action: PayloadAction<Toast>) => {
        state.push(action.payload)
        if (state.length > 3) state.shift()
      },
    },
    toastDismissed: (state, action: PayloadAction<string>) =>
      state.filter((toast) => toast.id !== action.payload),
  },
  selectors: { selectToasts: (state) => state },
})

export const { toastShown, toastDismissed } = toastSlice.actions
export const { selectToasts } = toastSlice.selectors
