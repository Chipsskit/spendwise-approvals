import { useState } from 'react'
import { Button } from '@/components/ui/Button.tsx'
import { storage } from '@/storage.ts'

type Theme = 'light' | 'dark'

/** public/theme.js sets the first value before React starts, so the page never flashes the wrong theme. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )
  const other: Theme = theme === 'dark' ? 'light' : 'dark'

  function toggle() {
    document.documentElement.dataset.theme = other
    storage.setItem('spendwise.theme', other)
    setTheme(other)
  }

  return (
    <Button
      variant="quiet"
      onClick={toggle}
      aria-label={`Use the ${other} theme`}
      className="px-2 sm:px-3"
    >
      <svg
        viewBox="0 0 20 20"
        aria-hidden
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        {theme === 'dark' ? (
          <>
            <circle cx="10" cy="10" r="3.6" />
            <path
              d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M15.8 4.2l-1.4 1.4M5.6 14.4l-1.4 1.4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path d="M16.6 12A7.2 7.2 0 018 3.4a7.2 7.2 0 108.6 8.6z" strokeLinejoin="round" />
        )}
      </svg>
    </Button>
  )
}
