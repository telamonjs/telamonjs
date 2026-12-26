'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
} from '../../ui/dialog'
import {
  Sheet,
  SheetContent,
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
import { useHeaderActionsResolver } from "../../providers/DialogDefaultsProvider"

export interface SplitDialogFrameProps {
  /** Whether the dialog is open */
  open: boolean
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void
  /** Dialog title (used for accessibility, sr-only when renderHeader is provided) */
  title: string
  /**
   * Dialog size preset.
   * @default 'full'
   */
  size?: DialogSize
  /**
   * Fixed height for the dialog.
   * @default 'h-[min(750px,85vh)]'
   */
  height?: string
  /** Force desktop mode (Dialog) even on mobile */
  forceDesktopMode?: boolean
  /**
   * A button beside the close button that makes the dialog fill the screen, and back. What was typed
   * stays; every opening starts in the normal size; nothing on a phone, `forceDesktopMode` included.
   * A `renderHeader` leaves `var(--dialog-nav, 0px)` free at its right (`DialogHeaderContent` does).
   * @default false
   */
  maximizable?: boolean
  /** Custom header renderer (replaces default title and its `actions`) */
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
  /** Left panel content (form, settings, etc.) */
  sidePanel: React.ReactNode
  /**
   * Width of the side panel.
   * @default 'w-[420px]'
   */
  sidePanelWidth?: string
  /** Main panel content (map, preview, etc.) */
  children: React.ReactNode
  /** Hint text displayed at the bottom of the main panel */
  mainPanelHint?: string
  /** Footer content (buttons) */
  footer?: React.ReactNode
  /** Optional className for the dialog */
  className?: string
}

/**
 * SplitDialogFrame - Dialog with side-by-side layout
 *
 * Provides a wide dialog with two panels: a fixed-width side panel (form/settings)
 * and a flexible main panel (map, preview, rich content). Includes consistent
 * header and footer styling from the telamonjs design system.
 *
 * On mobile (< 768px), falls back to a stacked layout on the whole screen.
 *
 * @example
 * ```tsx
 * <SplitDialogFrame
 *   open={open}
 *   onOpenChange={setOpen}
 *   title="Criar Nova Cerca"
 *   renderHeader={() => (
 *     <DialogHeaderContent item={null} config={headerConfig} mode="create" />
 *   )}
 *   sidePanel={<MyForm />}
 *   mainPanelHint="Clique no mapa para posicionar"
 *   footer={
 *     <>
 *       <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
 *       <Button type="submit">Criar</Button>
 *     </>
 *   }
 * >
 *   <GoogleMap ... />
 * </SplitDialogFrame>
 * ```
 */
export function SplitDialogFrame({
  open,
  onOpenChange,
  title,
  size = 'full',
  height = 'h-[min(750px,85vh)]',
  forceDesktopMode = false,
  maximizable = false,
  renderHeader,
  sidePanel,
  sidePanelWidth = 'w-[420px]',
  children,
  mainPanelHint,
  footer,
  className,
  actions,
  helpKey,
}: SplitDialogFrameProps) {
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

  // Mobile: stacked layout, the whole screen; header and footer never scroll
  if (isMobile) {
    return inFrame(
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className={MOBILE_FULLSCREEN_SHEET} aria-describedby={undefined}>
          <div data-slot="mobile-dialog-header" className={MOBILE_DIALOG_HEADER}>
            {renderHeader ? (
              <>
                {/* Same as DialogFrame: accessible title even with a custom header */}
                <SheetTitle className="sr-only">{title}</SheetTitle>
                {renderHeader()}
              </>
            ) : (
              // pr-12 clears the close button
              <div className="px-4 py-4 pr-12 border-b">
                {withHeaderActions(<SheetTitle className={MOBILE_DIALOG_TITLE}>{title}</SheetTitle>, headerActions, 'sheet')}
              </div>
            )}
          </div>
          <div
            data-slot="mobile-dialog-body"
            className={cn(MOBILE_DIALOG_BODY, !footer && SAFE_AREA_BOTTOM)}
          >
            <div className="p-4 space-y-4 border-b">{sidePanel}</div>
            <div className="relative h-[300px] shrink-0">{children}</div>
            {mainPanelHint && (
              <div className="px-4 py-2.5 bg-muted/50 border-t text-sm text-muted-foreground text-center">
                {mainPanelHint}
              </div>
            )}
          </div>
          {footer && (
            <div
              data-slot="mobile-dialog-footer"
              className={cn('shrink-0 border-t bg-muted/50', SAFE_AREA_BOTTOM)}
            >
              <SheetFooter className="gap-2 px-4 py-3">{footer}</SheetFooter>
            </div>
          )}
        </SheetContent>
      </Sheet>
    )
  }

  // Desktop: side-by-side layout. Stacked when the screen got narrow with it open
  const narrow = (classes: string) => !forceDesktopMode && classes
  const sizeClass = `w-[90vw] ${DIALOG_SIZES[resolveDialogSize(size)]}`

  return inFrame(
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          '!p-0 !gap-0 flex flex-col',
          height,
          sizeClass,
          className,
          maximize.className
        )}
      >
        {/* Header */}
        {renderHeader ? (
          <>
            <DialogTitle className="sr-only">{title}</DialogTitle>
            <div className="shrink-0">{renderHeader()}</div>
          </>
        ) : (
          <div className={cn('px-6 py-4 border-b shrink-0', canMaximize && 'pr-[calc(1.5rem+var(--dialog-nav))]')}>
            {withHeaderActions(<DialogTitle className="text-lg">{title}</DialogTitle>, headerActions, 'bar')}
          </div>
        )}

        {/* Body: side-by-side panels */}
        <div className={cn('flex flex-1 min-h-0', canMaximize && '[--dialog-nav:0px]', narrow('max-md:flex-col max-md:overflow-y-auto'))}>
          {/* Side panel */}
          <div
            className={cn(
              'shrink-0 border-r overflow-y-auto',
              sidePanelWidth,
              narrow('max-md:w-full max-md:overflow-visible max-md:border-r-0 max-md:border-b')
            )}
          >
            {sidePanel}
          </div>

          {/* Main panel */}
          <div className={cn('flex-1 flex flex-col min-w-0', narrow('max-md:flex-none'))}>
            <div className={cn('flex-1 relative', narrow('max-md:h-[300px] max-md:flex-none'))}>{children}</div>
            {mainPanelHint && (
              <div className="px-4 py-2.5 bg-muted/50 border-t text-sm text-muted-foreground text-center shrink-0">
                {mainPanelHint}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        {footer && (
          <DialogFooter className="border-t bg-muted/50 px-6 py-4 shrink-0 max-sm:gap-2">
            {footer}
          </DialogFooter>
        )}
        {maximize.button}
      </DialogContent>
    </Dialog>
  )
}
