import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'

// The default is one second, which a busy CI machine can miss without anything being wrong.
configure({ asyncUtilTimeout: 3_000 })

// jsdom has no layout engine, so a few browser features are missing. These stand-ins do the minimum.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.scrollTo = () => {}
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})
