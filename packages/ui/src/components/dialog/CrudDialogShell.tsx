'use client'

import * as React from 'react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../../ui/sheet'
import { cn } from '../../utils'
import { DialogLoadingState } from './DialogLoadingState'
import {
  MOBILE_DIALOG_BODY,
  MOBILE_DIALOG_HEADER,
  MOBILE_DIALOG_TITLE,
  MOBILE_FULLSCREEN_SHEET,
  MobileDialogContext,
  MobileFrameContext,
  SAFE_AREA_BOTTOM,
  useMobileFrame,
} from './mobile-fullscreen'
import { withHeaderActions } from './header-parts'
import { HeaderBoundary } from './RecordHeader'
import { DialogMaximize, MAXIMIZED_DIALOG } from './DialogMaximize'
import { DialogNavigation, type ViewDialogNavigation } from './DialogNavigation'
import { QueryErrorState } from '../utilities/QueryErrorState'
import {
  useHeaderActionsResolver,
  type DialogHeaderActionsContext,
  type HeaderActionsOverride,
} from '../../providers/DialogDefaultsProvider'

/**
 * Desktop loading/error status configuration.
 * When provided, the desktop branch renders a centered status dialog
 * (loading spinner / error alert) instead of the main content.
 */
export interface CrudDialogDesktopStatus {
  /** Size class applied to the status DialogContent (from getDialogClassName) */
  sizeClass: string
  /** Whether data is loading */
  isLoading: boolean
  /** Error message, if any */
  error: string | null
  /** "Try again" on the error state */
  onRetry?: () => void
}

/**
 * Props for the internal CrudDialogShell component.
 *
 * All classNames are passed pre-computed by the caller so each dialog
 * (Create/Edit/View) keeps its exact historical styling.
 */
export interface CrudDialogShellProps {
  /** Whether the dialog is open */
  open: boolean
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void
  /**
   * Resolved title string. Rendered visibly in the default header,
   * or as an sr-only title when a custom header is used.
   */
  title: string
  /**
   * Resolved description. Rendered below the title in the default header, or as
   * an sr-only description (still wired to aria-describedby) with a custom header.
   */
  description?: string
  /**
   * Pre-rendered custom header node (renderHeader / headerConfig already
   * resolved by the caller). `undefined` means "no custom header" and the
   * default header is rendered. `null` still counts as a custom header
   * (matches legacy `Boolean(renderHeader)` semantics).
   */
  customHeader?: React.ReactNode
  /** Force desktop Dialog even on mobile (ViewDialog only) */
  forceDesktopMode?: boolean
  /** Which dialog asks for the DialogDefaultsProvider header actions (default header only) */
  actionsMode: DialogHeaderActionsContext['mode']
  /** Record handed to the header actions (`null` in create / while loading) */
  actionsItem?: unknown
  /** The dialog's own header actions, replacing the provider default (ViewDialog `actions`) */
  actions?: HeaderActionsOverride<unknown>
  /** Handed to the header actions as `ctx.helpKey` */
  helpKey?: string

  // --- Mobile (full-screen Sheet) configuration ---
  /** Extra SheetContent classes over the full-screen frame (the app's dialogClassName minus sizes) */
  sheetContentClassName?: string
  /** Extra classes of the scrolling body (padding) */
  sheetBodyClassName?: string
  /** className for the default SheetHeader (when no custom header) */
  sheetHeaderClassName?: string
  /** className for the default SheetTitle (when no custom header) */
  sheetTitleClassName?: string

  // --- Desktop (Dialog) configuration ---
  /** DialogContent className (from getDialogClassName / caller-computed) */
  dialogContentClassName: string
  /** className of the body wrapper inside the Dialog */
  dialogBodyClassName: string
  /** className for the default DialogHeader (when no custom header) */
  dialogHeaderClassName?: string
  /** Wrap the desktop custom header in a flex-shrink-0 div (Create/Edit) */
  wrapDesktopCustomHeader?: boolean
  /**
   * When set, desktop renders a centered loading/error dialog instead of
   * the main content (Edit/View while fetching). Mobile ignores this and
   * renders children (which handle their own loading/error states).
   */
  desktopStatus?: CrudDialogDesktopStatus

  /** Previous/next buttons beside the close button (ViewDialog) */
  navigation?: ViewDialogNavigation
  /** A maximize button beside the close button; nothing on a phone. Default: off */
  maximizable?: boolean
  /** The record on screen is the previous one and another is loading: body and footer are inert */
  busy?: boolean

  /** Optional footer, rendered after the body in both modes (ViewDialog) */
  footer?: React.ReactNode
  /** Dialog body content */
  children: React.ReactNode
}

/**
 * Alt+Up / Alt+Down click the buttons. Not Alt+Left/Right: that is Back/Forward in the browser.
 * Left alone in a field (a select opens with it) and in anything the dialog's content portals out.
 */
function handleNavigationKey(e: React.KeyboardEvent<HTMLElement>) {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
  const target = e.target as HTMLElement
  if (!e.currentTarget.contains(target)) return
  if (target.closest('input, textarea, select, [contenteditable=true], [role=combobox]')) return
  e.preventDefault()
  e.currentTarget.querySelector<HTMLElement>(`[data-nav=${e.key.slice(5)}]`)?.click()
}

/**
 * CrudDialogShell - Internal shared frame for CreateDialog/EditDialog/ViewDialog.
 *
 * Consolidates the structure previously duplicated across the three CRUD
 * dialogs:
 * - Mobile full-screen Sheet vs desktop Dialog branching via useMobileFrame
 * - Header precedence: custom header (with a11y sr-only title) > default header
 * - Desktop centered loading/error status dialog
 * - Body wrapper + optional footer
 *
 * NOT part of the public API - do not export from src/index.ts.
 *
 * @internal
 */
export function CrudDialogShell({
  open,
  onOpenChange,
  title,
  description,
  customHeader,
  forceDesktopMode = false,
  actionsMode,
  actionsItem = null,
  actions,
  helpKey,
  sheetContentClassName,
  sheetBodyClassName,
  sheetHeaderClassName,
  sheetTitleClassName,
  dialogContentClassName,
  dialogBodyClassName,
  dialogHeaderClassName,
  wrapDesktopCustomHeader = false,
  desktopStatus,
  navigation,
  maximizable = false,
  busy = false,
  footer,
  children,
}: CrudDialogShellProps) {
  const mobileFrame = useMobileFrame(open)
  const isMobile = mobileFrame && !forceDesktopMode

  // Every opening starts in the normal size; while closing it stays as it is
  const [size, setSize] = React.useState({ open, maximized: false })
  if (open !== size.open) setSize({ open, maximized: !open && size.maximized })
  const canMaximize = maximizable && !mobileFrame
  const maximized = canMaximize && size.maximized

  const hasCustomHeader = customHeader !== undefined
  const richHeader = (
    <HeaderBoundary item={actionsItem} title={title}>
      {customHeader}
    </HeaderBoundary>
  )

  // A custom header owns its controls; the default header gets the dialog's
  // own `actions`, else the DialogDefaultsProvider default.
  const resolveActions = useHeaderActionsResolver()
  // Resolved only where the default header renders (not in the status card)
  const withActions = (titleNode: React.ReactNode) =>
    withHeaderActions(
      titleNode,
      resolveActions(actions, { mode: actionsMode, title, item: actionsItem, helpKey }),
      isMobile ? (navigation ? 'below' : 'sheet') : 'dialog'
    )

  // Keyed: the same buttons whatever the header and the status card do around them, so the
  // focus stays. `--dialog-nav` is the room a header leaves for them and for the maximize button.
  const navButtons = navigation && (
    <DialogNavigation
      key='navigation'
      navigation={navigation}
      title={busy || (desktopStatus && !isMobile) || !actionsItem ? '' : title}
      mobile={isMobile}
      besideMaximize={canMaximize}
    />
  )
  const maximizeButton = canMaximize && (
    <DialogMaximize
      key='maximize'
      maximized={maximized}
      onToggle={() => setSize({ open, maximized: !maximized })}
    />
  )
  const hasControls = Boolean(navigation) || canMaximize
  // Under a default header the form ends where its fields end: maximized, it grows (see
  // `[data-maximized-form]` in AdminForm) and its buttons go to the bottom of the screen
  const growForm = maximized && !hasCustomHeader && (actionsMode === 'create' || actionsMode === 'edit')
  const onKeyDown = navigation ? handleNavigationKey : undefined
  // An attribute, not the prop: React 18 does not know `inert`
  const inertWhileBusy = (el: HTMLElement | null) => {
    el?.toggleAttribute('inert', busy)
  }
  const bodyClass = hasControls && cn('[--dialog-nav:0px]', busy && 'opacity-60 transition-opacity delay-200')

  const inFrame = (dialog: React.ReactNode) => (
    <MobileFrameContext.Provider value={mobileFrame}>{dialog}</MobileFrameContext.Provider>
  )

  // Mobile: the whole screen (Sheet keeps Radix focus trap, Esc and aria).
  // Header and footer never scroll; only the body does.
  if (isMobile) {
    return inFrame(
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side='bottom'
          className={cn(MOBILE_FULLSCREEN_SHEET, navigation && '[--dialog-nav:5.5rem]', sheetContentClassName)}
          onKeyDown={onKeyDown}
        >
          <MobileDialogContext.Provider value>
            <div data-slot='mobile-dialog-header' className={MOBILE_DIALOG_HEADER}>
              {hasCustomHeader ? (
                <>
                  <SheetTitle className='sr-only'>{title}</SheetTitle>
                  {description && (
                    <SheetDescription className='sr-only'>
                      {description}
                    </SheetDescription>
                  )}
                  {richHeader}
                </>
              ) : (
                // pr-12 clears the close button
                <SheetHeader className={cn(
                    'px-4 pt-4 pb-3 pr-12 text-left',
                    navigation && 'pr-[calc(3rem+var(--dialog-nav))]',
                    sheetHeaderClassName
                  )}>
                  {withActions(
                    <SheetTitle className={cn(MOBILE_DIALOG_TITLE, sheetTitleClassName)}>{title}</SheetTitle>
                  )}
                  {description && (
                    <SheetDescription>{description}</SheetDescription>
                  )}
                </SheetHeader>
              )}
            </div>
            <div
              ref={inertWhileBusy}
              data-slot='mobile-dialog-body'
              className={cn(MOBILE_DIALOG_BODY, !footer && SAFE_AREA_BOTTOM, sheetBodyClassName, bodyClass)}
            >
              {children}
            </div>
            {footer && (
              <div ref={inertWhileBusy} data-slot='mobile-dialog-footer' className={cn('shrink-0', SAFE_AREA_BOTTOM)}>
                {footer}
              </div>
            )}
            {navButtons}
          </MobileDialogContext.Provider>
        </SheetContent>
      </Sheet>
    )
  }

  // Desktop: loading/error status dialog (clean centered card)
  // Only while open: swapping the DialogContent tree during the exit animation
  // (data is reset ~200ms after close) races the Radix Presence unmount.
  if (desktopStatus && open) {
    return inFrame(
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            'flex flex-col items-center justify-center',
            desktopStatus.sizeClass,
            maximized && MAXIMIZED_DIALOG
          )}
          onKeyDown={onKeyDown}
        >
          <DialogTitle className='sr-only'>{title}</DialogTitle>
          {desktopStatus.isLoading && <DialogLoadingState />}
          {desktopStatus.error && (
            <div className='py-8 w-full px-6'>
              <QueryErrorState
                error={desktopStatus.error}
                onRetry={desktopStatus.onRetry}
              />
            </div>
          )}
          {navButtons}
          {maximizeButton}
        </DialogContent>
      </Dialog>
    )
  }

  // Desktop: Use Dialog (centered modal)
  return inFrame(
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          dialogContentClassName,
          navigation && '[--dialog-nav:4.5rem]',
          canMaximize && (navigation ? '[--dialog-nav:6.25rem]' : '[--dialog-nav:2.75rem]'),
          maximized && MAXIMIZED_DIALOG
        )}
        data-maximized-form={growForm || undefined}
        onKeyDown={onKeyDown}
      >
        {hasCustomHeader ? (
          <>
            <DialogTitle className='sr-only'>{title}</DialogTitle>
            {description && (
              <DialogDescription className='sr-only'>
                {description}
              </DialogDescription>
            )}
            {wrapDesktopCustomHeader ? (
              <div className='flex-shrink-0'>{richHeader}</div>
            ) : (
              richHeader
            )}
          </>
        ) : (
          <DialogHeader
            className={cn(dialogHeaderClassName, hasControls && 'pr-[calc(1.5rem+var(--dialog-nav))]')}
          >
            {withActions(<DialogTitle>{title}</DialogTitle>)}
            {description && (
              <DialogDescription className='text-sm text-muted-foreground'>
                {description}
              </DialogDescription>
            )}
          </DialogHeader>
        )}
        <div ref={inertWhileBusy} className={cn(dialogBodyClassName, bodyClass, growForm && 'flex flex-col')}>
          {children}
        </div>
        {navigation && footer ? (
          <div ref={inertWhileBusy} className='contents'>
            {footer}
          </div>
        ) : (
          footer
        )}
        {navButtons}
        {maximizeButton}
      </DialogContent>
    </Dialog>
  )
}
