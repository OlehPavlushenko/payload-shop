// Button with BioHarmony variants: green primary (dark green on hover), soft green secondary, outline (green border
// and a soft fill on hover), ghost, link, nav. Press feedback (a slight scale) comes from globals.css.
import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/utilities/cn'

const buttonVariants = cva(
  "relative inline-flex items-center justify-center hover:cursor-pointer gap-2 whitespace-nowrap rounded-(--btn-radius) text-sm font-medium transition-[color,background-color,border-color,box-shadow,scale] duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        destructive:
          'bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
        outline:
          'border border-border bg-card text-heading hover:border-primary hover:bg-secondary/60 hover:text-primary',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground',
        ghost:
          'text-muted-foreground hover:bg-muted hover:text-heading [&.active]:text-heading py-2 px-3',
        link: 'text-primary underline-offset-4 hover:underline px-0',
        nav: 'text-heading hover:text-primary [&.active]:text-primary p-0 font-semibold text-[15px]',
      },
      size: {
        clear: '',
        default: 'h-11 px-5 has-[>svg]:px-4',
        sm: 'h-9 gap-1.5 px-3 has-[>svg]:px-2.5',
        lg: 'h-12 px-7 text-base has-[>svg]:px-5',
        icon: 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
