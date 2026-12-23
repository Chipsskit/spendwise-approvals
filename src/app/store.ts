import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import { useDispatch } from 'react-redux'
import { api } from '@/api/api.ts'
import { saveUserId, sessionSlice, userSwitched } from '@/api/sessionSlice.ts'
import { toastSlice } from '@/components/ui/toastSlice.ts'

export function createStore() {
  const listeners = createListenerMiddleware<RootState>()

  // Switching person must forget everything the previous person could see. The company directory is the
  // same for everyone, so it is put back: that avoids a blank screen between the two people.
  listeners.startListening({
    actionCreator: userSwitched,
    effect: (action, { dispatch, getOriginalState }) => {
      const root = getOriginalState()
      const { data: reference } = api.endpoints.getReference.select()(root)
      saveUserId(action.payload)
      dispatch(api.util.resetApiState())
      if (reference) void dispatch(api.util.upsertQueryData('getReference', undefined, reference))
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
type RootState = {
  [api.reducerPath]: ReturnType<typeof api.reducer>
  [sessionSlice.reducerPath]: ReturnType<typeof sessionSlice.reducer>
  [toastSlice.reducerPath]: ReturnType<typeof toastSlice.reducer>
}
export const useAppDispatch = useDispatch.withTypes<AppStore['dispatch']>()
