'use client'

import { useState, type ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'

/**
 * The frame of the two job detail modals: a Radix dialog (role, focus trap, Escape) with their own
 * header. Not `DialogContent`, which draws its own close button and is centered on a phone too.
 * Mounted only while open. `JobDialogHeading` names and describes it.
 */
export function JobDialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  // There is no trigger for Radix to give the focus back to
  const [opener] = useState(() => document.activeElement)
  return (
    <DialogPrimitive.Root open onOpenChange={open => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className='fixed inset-0 bg-black/50 z-[60] animate-in fade-in duration-200' />
        <DialogPrimitive.Content
          className='fixed inset-4 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-2xl md:max-h-[85vh] bg-background rounded-xl shadow-2xl z-[60] flex flex-col animate-in zoom-in-95 duration-200'
          onCloseAutoFocus={e => {
            e.preventDefault()
            if (opener instanceof HTMLElement) opener.focus()
          }}
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** The status of the job and its queue. */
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
