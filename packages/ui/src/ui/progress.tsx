'use client'

import * as React from 'react'
import * as ProgressPrimitive from '@radix-ui/react-progress'

import type { StatusTone } from '../types/dialog-header'
import { cn } from '../utils'
import { STATUS_TONE_DOT } from '../utils/color-presets'

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> & {
    /** Colors the bar by status tone (the hue of `STATUS_TONE_DOT`). Default: primary. */
    tone?: StatusTone
    /** Classes of the bar itself; `className` is the track. Wins over `tone`. */
    indicatorClassName?: string
  }
>(({ className, value, tone, indicatorClassName, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(
      'relative h-4 w-full overflow-hidden rounded-full bg-secondary',
      className
    )}
    value={value}
    {...props}
  >
    <ProgressPrimitive.Indicator
      className={cn(
        'h-full w-full flex-1 bg-primary transition-all',
        tone && STATUS_TONE_DOT[tone],
        indicatorClassName
      )}
      style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
    />
  </ProgressPrimitive.Root>
))
Progress.displayName = ProgressPrimitive.Root.displayName

export { Progress }
