// A message box (success, warning, error or plain) in the shop's soft colours; used by forms and RenderParams.
import clsx from 'clsx'
import React from 'react'

/* [
          classes.message,
          className,
          error && classes.error,
          success && classes.success,
          warning && classes.warning,
          !error && !success && !warning && classes.default,
        ]
          .filter(Boolean)
          .join(' '), */

export const Message: React.FC<{
  className?: string
  error?: React.ReactNode
  message?: React.ReactNode
  success?: React.ReactNode
  warning?: React.ReactNode
}> = ({ className, error, message, success, warning }) => {
  const messageToRender = message || error || success || warning

  if (messageToRender) {
    return (
      <div
        className={clsx(
          'p-4 my-8 rounded-[10px] text-sm',
          {
            'bg-primary/10 text-primary': Boolean(success),
            'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200':
              Boolean(warning),
            'bg-destructive/10 text-destructive': Boolean(error),
            'bg-muted text-heading': !success && !warning && !error,
          },
          className,
        )}
      >
        {messageToRender}
      </div>
    )
  }
  return null
}
