import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const alertVariants = cva('relative w-full rounded-lg border px-4 py-3 text-sm', {
  variants: {
    variant: {
      default: 'bg-card text-foreground border-border',
      destructive: 'border-destructive/40 bg-destructive/8 text-destructive',
      success: 'border-emerald-500/35 bg-emerald-500/8 text-emerald-800',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export function Alert({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
}
