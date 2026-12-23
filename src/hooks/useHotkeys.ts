import { useEffect, useEffectEvent } from 'react'

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  target.closest('input, textarea, select, [contenteditable]') !== null

/**
 * Single-key shortcuts for one screen. They stay silent while someone is typing, holding a modifier such
 * as Ctrl, or answering a dialog. WCAG 2.1.4 also requires a way to turn them off: pass `enabled`.
 */
export function useHotkeys(bindings: Record<string, () => void>, enabled = true): void {
  // An Effect Event always sees the latest bindings, so the listener is added once, not on every render.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey)
      return
    if (isTyping(event.target) || document.querySelector('dialog[open]')) return
    const run = bindings[event.key.toLowerCase()]
    if (!run) return
    event.preventDefault()
    run()
  })

  useEffect(() => {
    if (!enabled) return
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [enabled])
}
