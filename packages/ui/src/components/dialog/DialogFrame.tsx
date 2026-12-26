'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../../ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '../../ui/sheet'
import { cn } from '../../utils'
import { DialogSize, DIALOG_SIZES, resolveDialogSize } from '../../utils/spacing'
import {
  MOBILE_DIALOG_BODY,
  MOBILE_DIALOG_HEADER,
  MOBILE_DIALOG_TITLE,
  MOBILE_FULLSCREEN_SHEET,
  MobileFrameContext,
  SAFE_AREA_BOTTOM,
  useMobileFrame,
} from './mobile-fullscreen'
import { withHeaderActions } from './header-parts'
import { useMaximize } from './DialogMaximize'
import { useHeaderActionsResolver } from '../../providers/DialogDefaultsProvider'

export interface DialogFrameProps {
  /** Whether the dialog is open */
  open: boolean
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void
  /** Dialog title */
  title: string
  /**
   * Dialog size preset.
   * - 'sm': max-w-md
   * - 'md': max-w-2xl
   * - 'lg': max-w-4xl
   * - 'xl': max-w-6xl
   * - 'full': max-w-[95vw] (default)
   *
   * @default 'full'
   */
  size?: DialogSize
  /** Force desktop mode (Dialog) even on mobile - useful for wide content */
  forceDesktopMode?: boolean
  /**
   * A button beside the close button that makes the dialog fill the screen, and back. What was typed
   * stays; every opening starts in the normal size; nothing on a phone, `forceDesktopMode` included.
   * A `renderHeader` leaves `var(--dialog-nav, 0px)` free at its right (`DialogHeaderContent` does).
   * @default false
   */
  maximizable?: boolean
  /** Optional custom className for the dialog content */
  className?: string
  /** Dialog content */
  children: React.ReactNode
  /** Optional footer content */
  footer?: React.ReactNode
  /** Optional custom header renderer (wins over the default header and its `actions`) */
  renderHeader?: () => React.ReactNode
  /**
   * Extra controls at the right of the default header (e.g. a help button).
   * Replaces the `DialogDefaultsProvider` default (asked with `mode: 'frame'`);
   * `null` hides it. Ignored with `renderHeader`, which owns the whole header.
   */
  actions?: React.ReactNode
  /**
   * App-defined id of the help topic for this dialog, handed to the
   * `DialogDefaultsProvider` `headerActions` as `ctx.helpKey`.
   */
  helpKey?: string
}

/**
 * DialogFrame - Encapsulates mobile/desktop detection and rendering logic
 *
 * Automatically renders as Dialog on desktop, full screen on mobile (< 768px).
 * Eliminates duplicated useIsMobile and conditional rendering logic across dialogs.
 *
 * @example
 * ```tsx
 * <DialogFrame
 *   open={open}
 *   onOpenChange={setOpen}
 *   title="User Details"
 *   size="lg"
 *   footer={<Button onClick={handleSave}>Save</Button>}
 * >
 *   <div>Content here</div>
 * </DialogFrame>
 * ```
 */
export function DialogFrame({
  open,
  onOpenChange,
  title,
  size = 'full',
  forceDesktopMode = false,
  maximizable = false,
  className,
  children,
  footer,
  renderHeader,
  actions,
  helpKey,
}: DialogFrameProps) {
  const mobileFrame = useMobileFrame(open)
  const isMobile = mobileFrame && !forceDesktopMode
  const canMaximize = maximizable && !mobileFrame
  const maximize = useMaximize(open, canMaximize)
  const resolveActions = useHeaderActionsResolver()
  // Only the default header asks: renderHeader owns its controls
  const headerActions = renderHeader
    ? null
    : resolveActions(actions, { mode: 'frame', title, item: null, helpKey })

  const inFrame = (dialog: React.ReactNode) => (
    <MobileFrameContext.Provider value={mobileFrame}>{dialog}</MobileFrameContext.Provider>
  )

  // Mobile: the whole screen; header and footer never scroll
  if (isMobile) {
    return inFrame(
      <Sheet open={open} onOpenChange={onOpenChange}>
        {/* No description in sheet mode: tell Radix explicitly (a11y warning otherwise) */}
        <SheetContent side='bottom' className={MOBILE_FULLSCREEN_SHEET} aria-describedby={undefined}>
          <div data-slot='mobile-dialog-header' className={MOBILE_DIALOG_HEADER}>
            {renderHeader ? (
              <>
                {/* Keep an accessible title in sheet mode too, so custom headers
                    don't need their own DialogTitle (which duplicates the id on desktop) */}
                <SheetTitle className='sr-only'>{title}</SheetTitle>
                {renderHeader()}
              </>
            ) : (
              // pr-12 clears the close button
              <SheetHeader className='px-4 pt-4 pb-3 pr-12 text-left'>
                {withHeaderActions(<SheetTitle className={MOBILE_DIALOG_TITLE}>{title}</SheetTitle>, headerActions, 'sheet')}
              </SheetHeader>
            )}
          </div>
          <div
            data-slot='mobile-dialog-body'
            className={cn(MOBILE_DIALOG_BODY, 'px-4', !footer && SAFE_AREA_BOTTOM)}
          >
            {children}
          </div>
          {footer && (
            <div
              data-slot='mobile-dialog-footer'
              className={cn('shrink-0 border-t bg-muted/50', SAFE_AREA_BOTTOM)}
            >
              <SheetFooter className='gap-2 px-4 py-3'>{footer}</SheetFooter>
            </div>
          )}
        </SheetContent>
      </Sheet>
    )
  }

  // Desktop: Use Dialog (centered modal)
  const sizeClass = `w-[90vw] ${DIALOG_SIZES[resolveDialogSize(size)]}`
  const hasCustomHeader = Boolean(renderHeader)

  const finalDialogClassName = cn(
    'flex flex-col max-h-[90vh]',
    hasCustomHeader ? '!p-0 !gap-0' : 'px-6',
    sizeClass,
    className,
    maximize.className
  )

  return inFrame(
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={finalDialogClassName}>
        {hasCustomHeader ? (
          <>
            <DialogTitle className='sr-only'>{title}</DialogTitle>
            {renderHeader?.()}
          </>
        ) : (
          <DialogHeader className={cn(canMaximize && 'pr-[calc(1.5rem+var(--dialog-nav))]')}>
            {withHeaderActions(<DialogTitle>{title}</DialogTitle>, headerActions)}
          </DialogHeader>
        )}
        <div className={cn('flex-1 overflow-y-auto flex flex-col', !hasCustomHeader && 'mt-4', canMaximize && '[--dialog-nav:0px]')}>
          {children}
        </div>
        {footer && (
          <DialogFooter
            className={cn(
              'border-t bg-muted/50 px-6 py-4 max-sm:gap-2',
              !hasCustomHeader && '-mx-6 -mb-6'
            )}
          >
            {footer}
          </DialogFooter>
        )}
        {maximize.button}
      </DialogContent>
    </Dialog>
  )
}
