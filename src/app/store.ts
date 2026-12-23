import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import { useDispatch } from 'react-redux'
import { api } from '@/api/api.ts'
import { saveUserId, sessionSlice, userSwitched } from '@/api/sessionSlice.ts'
import { toastSlice } from '@/components/ui/toastSlice.ts'

export function createStore() {
  const listeners = createListenerMiddleware()

  // Switching person must forget everything the previous person could see.
  listeners.startListening({
    actionCreator: userSwitched,
    effect: (action, { dispatch }) => {
      saveUserId(action.payload)
      dispatch(api.util.resetApiState())
    },
  })

  return configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      [sessionSlice.reducerPath]: sessionSlice.reducer,
      [toastSlice.reducerPath]: toastSlice.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().prepend(listeners.middleware).concat(api.middleware),
  })
}

export type AppStore = ReturnType<typeof createStore>
export const useAppDispatch = useDispatch.withTypes<AppStore['dispatch']>()
