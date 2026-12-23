import { config } from 'zod'

// Zod normally tests whether it may compile validators with `new Function`. Our Content-Security-Policy
// forbids that, so the test alone is reported as a violation. This must run before any schema is created,
// which is why main.tsx imports it first.
config({ jitless: true })
