/**
 * Lets a visitor (or a test) make the demo API misbehave, so error handling can be seen and not just
 * claimed. The setting only exists in the browser that chose it.
 */
export const SCENARIOS = ['normal', 'slow', 'conflict', 'write_errors', 'read_errors'] as const
export type Scenario = (typeof SCENARIOS)[number]

const STORAGE_KEY = 'spendwise.scenario'

export function getScenario(): Scenario {
  const saved = localStorage.getItem(STORAGE_KEY)
  return SCENARIOS.find((scenario) => scenario === saved) ?? 'normal'
}

export function setScenario(scenario: Scenario): void {
  localStorage.setItem(STORAGE_KEY, scenario)
}
