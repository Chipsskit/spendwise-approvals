import { replaceBlockedStorage, storage } from './storage.ts'

const original = Object.getOwnPropertyDescriptor(window, 'localStorage')
afterEach(() => {
  if (original) Object.defineProperty(window, 'localStorage', original)
  else Reflect.deleteProperty(window, 'localStorage')
})

function blockStorage() {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get: () => {
      throw new DOMException('Blocked', 'SecurityError')
    },
  })
}

it('behaves as empty when the browser blocks storage', () => {
  blockStorage()
  expect(storage.getItem('key')).toBeNull()
  expect(() => storage.setItem('key', 'value')).not.toThrow()
  expect(() => storage.removeItem('key')).not.toThrow()
})

it('gives libraries a working stand-in', () => {
  blockStorage()
  replaceBlockedStorage()
  localStorage.setItem('key', 'value')
  expect(localStorage.getItem('key')).toBe('value')
  expect([localStorage.length, localStorage.key(0)]).toEqual([1, 'key'])
  localStorage.removeItem('key')
  expect(localStorage.getItem('key')).toBeNull()
  localStorage.setItem('key', 'value')
  localStorage.clear()
  expect(localStorage.length).toBe(0)
})

it('leaves working storage alone', () => {
  const before = window.localStorage
  replaceBlockedStorage()
  expect(window.localStorage).toBe(before)
})
