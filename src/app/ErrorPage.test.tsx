import { render, screen } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { ErrorPage } from './ErrorPage.tsx'

it('contains a crash inside the page that caused it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const Broken = () => {
    throw new Error('boom')
  }
  const router = createMemoryRouter([
    {
      path: '/',
      Component: () => (
        <>
          <p>Header still here</p>
          <Outlet />
        </>
      ),
      children: [{ ErrorBoundary: ErrorPage, children: [{ index: true, Component: Broken }] }],
    },
  ])
  render(<RouterProvider router={router} />)

  expect(await screen.findByRole('heading', { name: 'This page stopped working' })).toBeVisible()
  expect(screen.getByText('Header still here')).toBeVisible()
  expect(screen.queryByText('boom')).not.toBeInTheDocument()
  vi.restoreAllMocks()
})
