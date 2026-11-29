'use client'

import * as React from 'react'
import * as AvatarPrimitive from '@radix-ui/react-avatar'

import { cn } from '../utils'

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn(
      'relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full',
      className
    )}
    {...props}
  />
))
Avatar.displayName = AvatarPrimitive.Root.displayName

/**
 * Radix preloads the image with `new Image()` (eager, ignoring `loading`) and
 * renders the `<img>` only once loaded. With `loading='lazy'` (avatars in list
 * rows) this renders a native lazy `<img>` instead, layered over the fallback,
 * which shows while it loads and stays if it fails.
 */
const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => {
  const [failed, setFailed] = React.useState<unknown>()
  if (props.loading !== 'lazy') {
    return (
      <AvatarPrimitive.Image
        ref={ref}
        className={cn('aspect-square h-full w-full', className)}
        {...props}
      />
    )
  }
  const { onLoadingStatusChange, onLoad, onError, ...imgProps } = props
  // ponytail: the fallback stays mounted under the image, so a transparent image shows it through
  if (!props.src || failed === props.src) return null
  return (
    <img
      ref={ref}
      className={cn('absolute inset-0 aspect-square h-full w-full object-cover', className)}
      onLoad={e => {
        onLoadingStatusChange?.('loaded')
        onLoad?.(e)
      }}
      onError={e => {
        setFailed(props.src)
        onLoadingStatusChange?.('error')
        onError?.(e)
      }}
      {...imgProps}
    />
  )
})
AvatarImage.displayName = AvatarPrimitive.Image.displayName

const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn(
      'flex h-full w-full items-center justify-center rounded-full bg-muted',
      className
    )}
    {...props}
  />
))
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName

export { Avatar, AvatarImage, AvatarFallback }
