import './zodSetup.ts'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from './app/routes.tsx'
import { createStore } from './app/store.ts'
import { replaceBlockedStorage } from './storage.ts'
import './index.css'

async function start() {
  replaceBlockedStorage()

  // With VITE_API_MODE=live this branch disappears from the bundle, along with the demo data.
  if (import.meta.env.VITE_API_MODE !== 'live') {
    const { startMockApi } = await import('./mocks/start.ts')
    await startMockApi()
  }

  const root = document.getElementById('root')
  if (!root) throw new Error('index.html has no #root element')
  createRoot(root).render(
    <StrictMode>
      <Provider store={createStore()}>
        <RouterProvider router={createBrowserRouter(routes)} />
      </Provider>
    </StrictMode>,
  )
}

void start()
