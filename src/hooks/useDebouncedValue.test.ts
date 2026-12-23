import { act, renderHook } from '@testing-library/react'
import { useDebouncedValue } from './useDebouncedValue.ts'

it('waits for a pause and skips every value in between', () => {
  vi.useFakeTimers()
  const seen: string[] = []
  const { rerender } = renderHook(
    ({ text }) => {
      const settled = useDebouncedValue(text, 250)
      if (seen.at(-1) !== settled) seen.push(settled)
    },
    { initialProps: { text: '' } },
  )

  for (const text of ['p', 'pu', 'pun', 'pune']) {
    rerender({ text })
    act(() => vi.advanceTimersByTime(100)) // typing faster than the delay
  }
  expect(seen).toEqual([''])

  act(() => vi.advanceTimersByTime(250))
  expect(seen).toEqual(['', 'pune'])
  vi.useRealTimers()
})
