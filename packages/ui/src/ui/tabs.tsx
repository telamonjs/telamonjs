'use client'

import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cva } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../utils'

const Tabs = TabsPrimitive.Root

type TabsVariant = 'default' | 'pill'
type TabsSize = 'sm' | 'md'

interface TabsStyle {
  /** `'default'`: the segmented bar. `'pill'`: loose rounded buttons, no bar. */
  variant?: TabsVariant
  /** Pill height and text size (default `'md'`). The default variant has one size. */
  size?: TabsSize
}

// TabsList hands its variant and size to the triggers, so they are set once per list.
const TabsStyleContext = React.createContext<Required<TabsStyle>>({
  variant: 'default',
  size: 'md',
})

const tabsListVariants = cva('', {
  variants: {
    variant: {
      default:
        'inline-flex h-11 items-center justify-center rounded-t-md bg-border p-1 pb-0 text-muted-foreground',
      pill: 'inline-flex flex-wrap items-center gap-1.5',
    },
  },
})

const tabsTriggerVariants = cva('', {
  variants: {
    variant: {
      default:
        'inline-flex h-10 items-center justify-center whitespace-nowrap rounded-t-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground',
      pill: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-transparent font-medium text-muted-foreground ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=inactive]:hover:border-border data-[state=inactive]:hover:bg-muted data-[state=inactive]:hover:text-foreground data-[state=active]:border-primary/20 data-[state=active]:bg-primary/10 data-[state=active]:text-primary',
    },
    size: { sm: '', md: '' },
  },
  compoundVariants: [
    { variant: 'pill', size: 'sm', className: 'h-7 px-3 text-xs' },
    { variant: 'pill', size: 'md', className: 'h-9 px-4 text-sm' },
  ],
})

const tabsCountVariants = cva(
  'inline-flex items-center justify-center rounded-full font-semibold tabular-nums',
  {
    variants: {
      size: {
        sm: 'h-4 min-w-4 px-1 text-[10px]',
        md: 'h-5 min-w-5 px-1.5 text-xs',
      },
      highlight: {
        true: 'bg-primary text-primary-foreground',
        false: 'bg-muted text-muted-foreground',
      },
    },
  }
)

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & TabsStyle
>(({ className, variant = 'default', size = 'md', ...props }, ref) => {
  const style = React.useMemo(() => ({ variant, size }), [variant, size])
  return (
    <TabsStyleContext.Provider value={style}>
      <TabsPrimitive.List
        ref={ref}
        className={cn(tabsListVariants({ variant }), className)}
        {...props}
      />
    </TabsStyleContext.Provider>
  )
})
TabsList.displayName = TabsPrimitive.List.displayName

interface TabsTriggerExtraProps extends TabsStyle {
  /** A counter next to the label, read as part of the tab's name ("Queue 17"). 0 renders. */
  count?: number
  /** Emphasizes the count (primary). */
  highlight?: boolean
}

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> &
    TabsTriggerExtraProps
>(
  (
    { className, variant, size, count, highlight = false, children, ...props },
    ref
  ) => {
    const list = React.useContext(TabsStyleContext)
    const s = size ?? list.size
    return (
      <TabsPrimitive.Trigger
        ref={ref}
        className={cn(
          tabsTriggerVariants({ variant: variant ?? list.variant, size: s }),
          className
        )}
        {...props}
      >
        {children}
        {count !== undefined && (
          <>
            {/* the space keeps label and count apart in the accessible name */}{' '}
            <span className={tabsCountVariants({ size: s, highlight })}>
              {count}
            </span>
          </>
        )}
      </TabsPrimitive.Trigger>
    )
  }
)
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-0 border-4 border-t-0 p-4 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsContent, TabsList, TabsTrigger }
