import { cx } from './cx.ts'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'highlight'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-carbon text-on-carbon border-carbon hover:bg-carbon-strong',
  secondary: 'bg-sheet text-ink border-rule-strong hover:bg-blue-soft',
  quiet: 'bg-transparent text-ink border-transparent hover:bg-blue-soft',
  highlight: 'bg-canary text-canary-ink border-canary-ink',
  danger: 'bg-sheet text-pink-ink border-pink-ink hover:bg-pink-soft',
}

/** Shared by <Button> and by links that should look like one. */
export const buttonStyles = (variant: ButtonVariant = 'secondary', className?: string): string =>
  cx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4 font-medium whitespace-nowrap sm:min-h-10',
    'transition-colors disabled:opacity-60',
    VARIANTS[variant],
    className,
  )
