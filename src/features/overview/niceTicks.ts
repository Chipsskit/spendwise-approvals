/**
 * Round axis labels from zero to just above `max`: 0, 5, 10, 15 and not 0, 6.5, 13, 19.5.
 * The step is always 1, 2 or 5 times a power of ten.
 */
export function getNiceTicks(max: number, targetCount = 5): number[] {
  if (max <= 0) return [0]
  const roughStep = max / targetCount
  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= roughStep) ?? 10) * magnitude
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step)
}
