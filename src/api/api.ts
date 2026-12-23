import { createApi, fetchBaseQuery, retry } from '@reduxjs/toolkit/query/react'
import { z } from 'zod'
import {
  budgetSchema,
  claimSchema,
  claimSummarySchema,
  overviewSchema,
  referenceDataSchema,
} from '@/domain/schemas.ts'
import type {
  Budget,
  Claim,
  ClaimAction,
  ClaimPayload,
  ClaimSummary,
  Overview,
  ReferenceData,
} from '@/domain/schemas.ts'
import { selectUserId } from './sessionSlice.ts'
import type { sessionSlice } from './sessionSlice.ts'

type SessionRoot = { [sessionSlice.reducerPath]: ReturnType<typeof sessionSlice.reducer> }

/** Resolved against the page, because Node's fetch (used in tests) refuses relative addresses. */
const baseUrl = new URL(import.meta.env.VITE_API_BASE_URL ?? '/api', window.location.origin).href

const rawBaseQuery = fetchBaseQuery({
  baseUrl,
  timeout: 15_000,
  prepareHeaders: (headers, { getState }) => {
    headers.set('x-demo-user', selectUserId(getState() as SessionRoot))
    return headers
  },
})

/**
 * Reads are retried twice after a server error, with a growing pause. Writes are never retried here:
 * after a dropped connection we cannot know whether the approval already went through.
 */
const baseQuery = retry(rawBaseQuery, {
  retryCondition: (error, _args, { attempt, baseQueryApi }) => {
    const { status } = error as { status?: unknown }
    const isServerError = typeof status === 'number' && status >= 500
    return (
      baseQueryApi.type === 'query' && attempt <= 2 && (isServerError || status === 'FETCH_ERROR')
    )
  },
  backoff: (attempt) =>
    new Promise((resolve) =>
      setTimeout(resolve, import.meta.env.MODE === 'test' ? 0 : 300 * 2 ** attempt),
    ),
})

export interface ClaimFilters {
  search: string
  statuses: readonly string[]
  costCentreIds: readonly string[]
  flaggedOnly: boolean
  month: string | null
  sort: 'submittedAt' | 'totalPaise' | 'submitter'
  direction: 'asc' | 'desc'
}

export interface Decision {
  claimId: string
  action: Exclude<ClaimAction, 'resubmit'>
  comment: string | null
  version: number
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Claim', 'ClaimList', 'Overview', 'Budget'],
  endpoints: (build) => ({
    getReference: build.query<ReferenceData, void>({
      query: () => '/reference',
      responseSchema: referenceDataSchema,
      keepUnusedDataFor: 3_600,
    }),

    getOverview: build.query<Overview, 'current' | 'previous'>({
      query: (period) => ({ url: '/overview', params: { period } }),
      responseSchema: overviewSchema,
      providesTags: ['Overview'],
    }),

    getClaims: build.query<ClaimSummary[], ClaimFilters>({
      query: ({ search, statuses, costCentreIds, flaggedOnly, month, sort, direction }) => ({
        url: '/claims',
        params: {
          sort,
          direction,
          ...(search && { search }),
          ...(statuses.length > 0 && { statuses: statuses.join(',') }),
          ...(costCentreIds.length > 0 && { costCentreIds: costCentreIds.join(',') }),
          ...(flaggedOnly && { flaggedOnly }),
          ...(month && { month }),
        },
      }),
      responseSchema: z.array(claimSummarySchema),
      providesTags: ['ClaimList'],
    }),

    getReviewQueue: build.query<ClaimSummary[], void>({
      query: () => '/review-queue',
      responseSchema: z.array(claimSummarySchema),
      providesTags: ['ClaimList'],
    }),

    getClaim: build.query<Claim, string>({
      query: (id) => `/claims/${encodeURIComponent(id)}`,
      responseSchema: claimSchema,
      providesTags: (_result, _error, id) => [{ type: 'Claim', id }],
    }),

    getBudget: build.query<Budget, string>({
      query: (costCentreId) => `/budgets/${encodeURIComponent(costCentreId)}`,
      responseSchema: budgetSchema,
      providesTags: ['Budget'],
    }),

    createClaim: build.mutation<Claim, ClaimPayload>({
      query: (body) => ({ url: '/claims', method: 'POST', body }),
      responseSchema: claimSchema,
      invalidatesTags: ['ClaimList', 'Overview', 'Budget'],
    }),

    resubmitClaim: build.mutation<Claim, { id: string; version: number; payload: ClaimPayload }>({
      query: ({ id, version, payload }) => ({
        url: `/claims/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
        headers: { 'if-match': String(version) },
      }),
      responseSchema: claimSchema,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Claim', id },
        'ClaimList',
        'Overview',
        'Budget',
      ],
    }),

    decideClaim: build.mutation<Claim, Decision>({
      query: ({ claimId, ...body }) => ({
        url: `/claims/${encodeURIComponent(claimId)}/decisions`,
        method: 'POST',
        body,
      }),
      responseSchema: claimSchema,

      /**
       * Optimistic update. The claim leaves the queue at once, so a reviewer can keep going without
       * waiting. If the server says no, the claim goes back in.
       *
       * RTK Query offers `patch.undo()` for this, but it restores list positions, not items. With two
       * decisions in flight, undoing the first would also bring back the second. So the claim is put back
       * by id instead.
       */
      async onQueryStarted({ claimId }, { dispatch, getState, queryFulfilled }) {
        const { data: queue } = api.endpoints.getReviewQueue.select()(getState())
        const removed = queue?.find((claim) => claim.id === claimId)
        dispatch(
          api.util.updateQueryData('getReviewQueue', undefined, (draft) =>
            draft.filter((claim) => claim.id !== claimId),
          ),
        )
        try {
          const { data: updated } = await queryFulfilled
          void dispatch(api.util.upsertQueryData('getClaim', claimId, updated))
        } catch {
          if (!removed) return
          dispatch(
            api.util.updateQueryData('getReviewQueue', undefined, (draft) => {
              if (draft.some((claim) => claim.id === claimId)) return
              draft.push(removed)
              draft.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
            }),
          )
        }
      },

      // Runs after success and after failure. After a conflict, the lists on screen are the stale part.
      invalidatesTags: (_result, error, { claimId }) =>
        error
          ? [{ type: 'Claim', id: claimId }, 'ClaimList', 'Overview', 'Budget']
          : ['ClaimList', 'Overview', 'Budget'],
    }),
  }),
})

export const {
  useGetReferenceQuery,
  useGetOverviewQuery,
  useGetClaimsQuery,
  useGetReviewQueueQuery,
  useGetClaimQuery,
  useGetBudgetQuery,
  useCreateClaimMutation,
  useResubmitClaimMutation,
  useDecideClaimMutation,
  usePrefetch,
} = api
