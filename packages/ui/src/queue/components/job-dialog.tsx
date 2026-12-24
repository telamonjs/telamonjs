'use client'

import type { ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cn } from '../../utils/cn'
import { useReturnFocus } from '../../utils/use-return-focus'

/**
 * The frame of the modals of the jobs dashboard: a Radix dialog (role, focus trap, Escape) with
 * their own header; `className` sets the width. Not `DialogContent`, which draws its own close button and is centered on a phone too.
 * Mounted only while open. `JobDialogHeading` names and describes it.
 */
export function JobDialog({
  onClose,
  onEscapeKeyDown,
  className,
  children,
}: {
  onClose: () => void
  /** Prevent the default to keep it open: Escape closes something inside first. */
  onEscapeKeyDown?: (event: KeyboardEvent) => void
  className?: string
  children: ReactNode
}) {
  const { openerMarker, onCloseAutoFocus } = useReturnFocus()
  return (
    <DialogPrimitive.Root open onOpenChange={open => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className='fixed inset-0 bg-black/50 z-[60] animate-in fade-in duration-200' />
        <DialogPrimitive.Content
          className={cn(
            'fixed inset-4 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-2xl md:max-h-[85vh] bg-background rounded-xl shadow-2xl z-[60] flex flex-col animate-in zoom-in-95 duration-200',
            className
          )}
          onEscapeKeyDown={onEscapeKeyDown}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          {openerMarker}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** Names and describes the dialog: for a job, its status and its queue. */
export function JobDialogHeading({ title, description }: { title: ReactNode; description: ReactNode }) {
  return (
    <div>
      <DialogPrimitive.Title className='text-lg font-semibold'>{title}</DialogPrimitive.Title>
      <DialogPrimitive.Description className='text-sm text-muted-foreground'>
        {description}
      </DialogPrimitive.Description>
    </div>
  )
}
