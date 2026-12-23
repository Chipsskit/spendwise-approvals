import type { RouteObject } from 'react-router'
import { Loading } from '@/components/ui/feedback.tsx'
import { ClaimPage } from '@/features/claims/ClaimPage.tsx'
import { ClaimsPage } from '@/features/claims/ClaimsPage.tsx'
import { ErrorPage, NotFoundPage } from './ErrorPage.tsx'
import { HomeRedirect } from './HomeRedirect.tsx'
import { Layout } from './Layout.tsx'

/**
 * `lazy` pages are separate downloads. The overview carries the chart library and the form carries the
 * form library, so someone who only opens a claim never pays for either.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    Component: Layout,
    HydrateFallback: () => <Loading label="Loading" />,
    children: [
      {
        // A route without a path: its error boundary covers every page but keeps the header on screen.
        ErrorBoundary: ErrorPage,
        children: [
          { index: true, Component: HomeRedirect },
          {
            path: 'overview',
            lazy: async () => {
              const { OverviewPage } = await import('@/features/overview/OverviewPage.tsx')
              return { Component: OverviewPage }
            },
          },
          {
            path: 'review/:claimId?',
            lazy: async () => {
              const { ReviewPage } = await import('@/features/review/ReviewPage.tsx')
              return { Component: ReviewPage }
            },
          },
          { path: 'claims', Component: ClaimsPage },
          {
            path: 'claims/new',
            lazy: async () => {
              const { NewClaimPage } = await import('@/features/claim-form/NewClaimPage.tsx')
              return { Component: NewClaimPage }
            },
          },
          { path: 'claims/:claimId', Component: ClaimPage },
          {
            path: 'claims/:claimId/edit',
            lazy: async () => {
              const { EditClaimPage } = await import('@/features/claim-form/EditClaimPage.tsx')
              return { Component: EditClaimPage }
            },
          },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
]
