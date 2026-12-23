import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { storage } from '@/storage.ts'

/** Who the visitor is acting as. Every request needs it, so it lives in the store beside the API cache. */

const STORAGE_KEY = 'spendwise.user'
export const DEFAULT_USER_ID = 'u-vikram'

interface SessionState {
  userId: string
}

export const sessionSlice = createSlice({
  name: 'session',
  initialState: (): SessionState => ({
    userId: storage.getItem(STORAGE_KEY) ?? DEFAULT_USER_ID,
  }),
  reducers: {
    userSwitched(state, action: PayloadAction<string>) {
      state.userId = action.payload
    },
  },
  selectors: { selectUserId: (state) => state.userId },
})

export const { userSwitched } = sessionSlice.actions
export const { selectUserId } = sessionSlice.selectors

export const saveUserId = (userId: string): void => storage.setItem(STORAGE_KEY, userId)
