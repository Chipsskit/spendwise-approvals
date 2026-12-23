import type { ComponentProps } from 'react'
import { buttonStyles } from './buttonStyles.ts'
import type { ButtonVariant } from './buttonStyles.ts'

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  /** Blocks a second click while a request is running, but keeps the button focusable. */
  isBusy?: boolean
}

export function Button({
  variant,
  isBusy = false,
  className,
  onClick,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      // `type` defaults to "button" because the HTML default, "submit", sends forms by accident.
      type={type}
      aria-disabled={isBusy || undefined}
      onClick={isBusy ? (event) => event.preventDefault() : onClick}
      className={buttonStyles(variant, className)}
    />
  )
}
