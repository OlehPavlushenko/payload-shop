// A form field's wrapper. The width set in the form builder is applied by the form's row (Form/Component: each
// field's share of a wrapping row), so here the field just fills its cell.
import * as React from 'react'

export const Width: React.FC<{
  children: React.ReactNode
  className?: string
  width?: number | string
}> = ({ children, className, width }) => {
  return (
    <div className={className} data-width={width}>
      {children}
    </div>
  )
}
