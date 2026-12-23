/**
 * localStorage that cannot crash the app. Browsers may block it (strict privacy settings) or refuse to
 * write (full), and in both cases merely touching it throws. Everything we keep there is a convenience.
 */
export const storage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value)
    } catch {
      // Nothing to do: the setting simply lasts until the page is closed.
    }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key)
    } catch {
      // Same as above.
    }
  },
}

/**
 * The wrapper above protects our own code, but libraries touch localStorage directly (MSW does while it
 * loads). Where the browser blocks it, this puts an in-memory stand-in in its place. Call it first.
 */
export function replaceBlockedStorage(): void {
  try {
    void window.localStorage
  } catch {
    const items = new Map<string, string>()
    const memoryStorage: Storage = {
      get length() {
        return items.size
      },
      key: (index) => [...items.keys()][index] ?? null,
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, String(value)),
      removeItem: (key) => void items.delete(key),
      clear: () => items.clear(),
    }
    Object.defineProperty(window, 'localStorage', { value: memoryStorage, configurable: true })
  }
}
