import { useSelector } from 'react-redux'
import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router'
import { useGetReviewQueueQuery } from '@/api/api.ts'
import { selectUserId, userSwitched } from '@/api/sessionSlice.ts'
import { buttonStyles } from '@/components/ui/buttonStyles.ts'
import { cx } from '@/components/ui/cx.ts'
import { Toaster } from '@/components/ui/Toaster.tsx'
import { ROLE_LABELS } from '@/domain/labels.ts'
import { DemoControls } from '@/features/demo/DemoControls.tsx'
import { DemoNotice } from '@/features/demo/DemoNotice.tsx'
import { useWorkspace } from '@/features/workspace/workspaceContext.ts'
import { WorkspaceProvider } from '@/features/workspace/WorkspaceProvider.tsx'
import { useAppDispatch } from './store.ts'
import { ThemeToggle } from './ThemeToggle.tsx'

const isDemo = import.meta.env.VITE_API_MODE !== 'live'

export function Layout() {
  const userId = useSelector(selectUserId)
  return (
    <WorkspaceProvider>
      <a
        href="#main"
        className="sr-only z-40 bg-carbon px-4 py-2 text-on-carbon focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Header />
      {/* A new key per person rebuilds the page, so no half-filled form or selection carries over. */}
      <main key={userId} id="main" className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6 md:pb-16">
        {isDemo && <DemoNotice />}
        <Outlet />
      </main>
      <Toaster />
      <ScrollRestoration />
    </WorkspaceProvider>
  )
}

function Header() {
  const { currentUser } = useWorkspace()
  const isReviewer = currentUser.role !== 'employee'

  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-sheet">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-4 sm:gap-2 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 text-xl font-bold sm:mr-2 lg:mr-6">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="max-sm:sr-only md:max-lg:sr-only">SpendWise</span>
        </Link>

        <nav
          aria-label="Main"
          className="flex self-stretch max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:h-16 max-md:justify-around max-md:border-t max-md:border-rule max-md:bg-sheet"
        >
          {isReviewer && <NavItem to="/overview">Overview</NavItem>}
          {isReviewer && (
            <NavItem to="/review">
              Review <QueueCount />
            </NavItem>
          )}
          <NavItem to="/claims">Claims</NavItem>
          <NavItem to="/claims/new" className="md:hidden">
            New claim
          </NavItem>
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
          <PersonSwitcher />
          {isDemo && <DemoControls />}
          <ThemeToggle />
          <Link to="/claims/new" className={buttonStyles('primary', 'max-md:hidden')}>
            New claim
          </Link>
        </div>
      </div>
    </header>
  )
}

function NavItem({
  to,
  className,
  children,
}: {
  to: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <NavLink
      to={to}
      end={to === '/claims'}
      className={({ isActive }) =>
        cx(
          'flex items-center gap-1.5 px-3 font-medium whitespace-nowrap -outline-offset-4 max-md:grow max-md:justify-center max-md:px-1',
          isActive
            ? 'text-carbon-strong shadow-[inset_0_-3px_var(--carbon)] max-md:shadow-[inset_0_3px_var(--carbon)]'
            : 'text-ink-soft hover:text-ink',
          className,
        )
      }
    >
      {children}
    </NavLink>
  )
}

function QueueCount() {
  // `selectFromResult` re-renders this badge only when the number changes, not on every queue update.
  const { count } = useGetReviewQueueQuery(undefined, {
    selectFromResult: ({ data }) => ({ count: data?.length }),
  })
  if (!count) return null
  return (
    <span className="rounded-sm bg-canary px-1.5 text-sm font-semibold text-canary-ink figures">
      {count}
      <span className="sr-only"> waiting</span>
    </span>
  )
}

const PERSONA_IDS = ['u-ananya', 'u-vikram', 'u-farah']

function PersonSwitcher() {
  const { currentUser, users } = useWorkspace()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className="text-sm text-ink-soft max-lg:sr-only">Viewing as</span>
      <select
        value={currentUser.id}
        onChange={(event) => {
          dispatch(userSwitched(event.target.value))
          void navigate('/')
        }}
        className="min-h-10 max-w-44 min-w-24 truncate rounded-md border border-rule-strong bg-sheet px-2 font-medium sm:max-w-60"
      >
        {users
          .filter((user) => PERSONA_IDS.includes(user.id))
          .map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}, {ROLE_LABELS[user.role].toLowerCase()}
            </option>
          ))}
      </select>
    </label>
  )
}
