import { z } from 'zod'

/**
 * Every error the API can return, as a discriminated union on `code`. The UI switches on the code and
 * never has to guess from a status number or search inside a message.
 */
export const apiProblemSchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('VERSION_CONFLICT'),
    message: z.string(),
    /** Who changed the claim while it was open on this screen. */
    changedBy: z.string(),
  }),
  z.object({
    code: z.literal('INVALID_FIELDS'),
    message: z.string(),
    fields: z.array(z.object({ path: z.string(), message: z.string() })),
  }),
  z.object({ code: z.literal('NOT_ALLOWED'), message: z.string() }),
  z.object({ code: z.literal('NOT_FOUND'), message: z.string() }),
  z.object({ code: z.literal('SERVER_ERROR'), message: z.string() }),
])

export type ApiProblem =
  z.infer<typeof apiProblemSchema> | { code: 'OFFLINE' | 'UNEXPECTED'; message: string }

/**
 * Turns whatever RTK Query rejected with (an HTTP error, a dropped connection, a timeout, a response of
 * the wrong shape) into one typed problem. `unknown` forces every case to be checked before use.
 */
export function toApiProblem(error: unknown): ApiProblem {
  if (typeof error === 'object' && error !== null) {
    if ('data' in error) {
      const parsed = apiProblemSchema.safeParse(error.data)
      if (parsed.success) return parsed.data
    }
    if ('status' in error && (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR')) {
      return {
        code: 'OFFLINE',
        message: 'No answer from the server. Check your connection and try again.',
      }
    }
  }
  return { code: 'UNEXPECTED', message: 'Something went wrong on our side. Try again in a moment.' }
}
