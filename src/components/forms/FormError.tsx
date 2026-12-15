// A form's error line (under a field, or the form's own message above its button). It always takes one line, empty
// until there is an error, so a message appearing never pushes the form. Read by screen readers as it changes.
import clsx from 'clsx'

type Props = {
  message?: React.ReactNode
  as?: 'p' | 'span'
  className?: string
}

export const FormError: React.FC<Props> = ({ message, as, className }) => {
  const Element = as || 'p'
  return (
    <Element
      aria-live="polite"
      className={clsx('min-h-4.5 text-[13px] leading-4.5 text-destructive', className)}
      role={message ? 'alert' : undefined}
    >
      {message}
    </Element>
  )
}
