import { getResponse } from 'msw'
import { setupWorker } from 'msw/browser'
import { createDb } from './db.ts'
import { createHandlers } from './handlers.ts'
import { getScenario } from './scenario.ts'

/**
 * Starts the demo API in the browser. Normally a service worker answers the requests, so they show up in
 * the Network tab like real ones. Some places have no service workers (in-app browsers on iPhones, private
 * windows in Firefox), and a visitor may well open a link there. Those get the same handlers through `fetch`.
 */
export async function startMockApi(): Promise<void> {
  const db = createDb({ store: localStorage })
  const handlers = createHandlers({ db, getScenario, latencyMs: 180 })

  try {
    await setupWorker(...handlers).start({ quiet: true, onUnhandledFrame: 'bypass' })
  } catch {
    const realFetch = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      const request = new Request(input, init)
      return (await getResponse(handlers, request)) ?? realFetch(request)
    }
  }
}

/** Throws away every change this visitor made and starts again from the seeded data. */
export function resetDemoData(): void {
  localStorage.removeItem('spendwise.changes')
  localStorage.removeItem('spendwise.scenario')
  window.location.assign('/')
}
