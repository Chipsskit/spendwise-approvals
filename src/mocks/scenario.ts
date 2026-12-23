import { storage } from '@/storage.ts'

/**
 * Lets a visitor (or a test) make the demo API misbehave, so error handling can be seen and not just
 * claimed. The setting only exists in the browser that chose it.
 */
export const SCENARIOS = ['normal', 'slow', 'conflict', 'write_errors', 'read_errors'] as const
export type Scenario = (typeof SCENARIOS)[number]

const SCENARIO_KEY = 'spendwise.scenario'
export const CHANGES_KEY = 'spendwise.changes'

export function getScenario(): Scenario {
  const saved = storage.getItem(SCENARIO_KEY)
  return SCENARIOS.find((scenario) => scenario === saved) ?? 'normal'
}

export function setScenario(scenario: Scenario): void {
  storage.setItem(SCENARIO_KEY, scenario)
}

/** Throws away every change this visitor made and starts again from the seeded data. */
export function resetDemoData(): void {
  storage.removeItem(CHANGES_KEY)
  storage.removeItem(SCENARIO_KEY)
  window.location.assign('/')
}
