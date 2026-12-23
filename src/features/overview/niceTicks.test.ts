import { getNiceTicks } from './niceTicks.ts'

it.each([
  [26, [0, 10, 20, 30]],
  [72, [0, 20, 40, 60, 80]],
  [20, [0, 5, 10, 15, 20]],
  [0, [0]],
])('rounds the axis for a maximum of %d', (max, expected) => {
  expect(getNiceTicks(max)).toEqual(expected)
})

it('always reaches the largest value', () => {
  for (const max of [1, 7, 99, 1_234, 260_000_000])
    expect(getNiceTicks(max).at(-1)).toBeGreaterThanOrEqual(max)
})
