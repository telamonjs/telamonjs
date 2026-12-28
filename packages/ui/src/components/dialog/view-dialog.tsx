'use client'

import * as React from 'react'
import { Loader2, Pencil, Trash2, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { useTelamonjsT } from '../../i18n/use-t'
import { useDialogData } from '../../hooks/useDialogData'
import { whileSaving } from '../../hooks/leave-guard'
import {
  useDialogGuard,
  type UseUnsavedChangesGuardReturn,
} from '../../hooks/useUnsavedChangesGuard'
import { RecordRefreshProvider } from '../../contexts/RecordRefreshContext'
import { cn } from '../../utils'
import { Button } from '../../ui/button'
import {
  DialogSize,
  DialogHeight,
  getDialogClassName,
  getSheetClassName,
} from '../../utils/spacing'
import { DialogLoadingState } from './DialogLoadingState'
import { QueryErrorState } from '../utilities/QueryErrorState'
import { logger } from '../../utils/logger'
import type { ColorPreset, DialogHeaderConfig } from '../../types/dialog-header'
import { ConfirmActionDialog, type ConfirmActionDialogProps } from './confirm-action-dialog'
import { createHeaderRenderer } from './DialogHeaderContent'
import { useRecordTitle } from './resolve-dialog-title'
import { DialogGuardScope } from './DialogGuardScope'
import { CrudDialogShell } from './CrudDialogShell'
import { RecordHeader } from './RecordHeader'
import type { ViewDialogNavigation } from './DialogNavigation'
import { useMobileFrame } from './mobile-fullscreen'
import { useFooterClose, type HeaderActionsOverride } from '../../providers/DialogDefaultsProvider'
import { usePermissionChecker } from '../../providers/PermissionsProvider'
import type { DataTableActionsConfig } from '../../types/actions'
import {
  PHONE_FOOTER_ROW,
  footerActionsOf,
  footerButtons,
  type PortalFooterAction,
} from './FooterActions'
import { mergeUnder } from './merge-under'

export interface ViewDialogProps<T extends Record<string, unknown>> {
  /** Entity ID to view (null when dialog is closed) */
  id: string | null
  /** Whether the dialog is open */
  open: boolean
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void
  /**
   * The query param that opens this dialog, when the page opens it by the address (`?view=<id>`):
   * with unsaved changes, a Back that takes the param away asks first. It neither reads nor writes
   * the address. Inside a `ListPage`, `dialogs.*.urlParam` says it already.
   */
  urlParam?: string
  /** Server Action to fetch entity data by ID */
  fetchAction: (id: string) => Promise<T>
  /** Dialog title (string or function that receives item) */
  title: string | ((item: T) => string)
  /** Dialog description, rendered below the title (sr-only with a custom header) */
  description?: string
  /** Render function for content - receives fetched data */
  renderContent: (data: T) => React.ReactNode
  /**
   * Optional custom header render function.
   * When provided, replaces the default DialogHeader with custom content.
   * Use for rich headers with icons, badges, stats cards, etc.
   *
   * @example
   * ```tsx
   * renderHeader={(data) => (
   *   <div className="border-b bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4">
   *     <div className="flex items-center gap-3">
   *       <div className="rounded-full bg-blue-600 p-2">
   *         <Building className="h-5 w-5 text-white" />
   *       </div>
   *       <div>
   *         <h2 className="font-semibold">{data.nome}</h2>
   *         <p className="text-xs text-muted-foreground">{data.codigo}</p>
   *       </div>
   *     </div>
   *   </div>
   * )}
   * ```
   */
  renderHeader?: (data: T) => React.ReactNode
  /**
   * Declarative header configuration.
   * Alternative to renderHeader - provides a structured way to configure
   * dialog headers with icons, badges, and stats.
   *
   * When both headerConfig and renderHeader are provided, renderHeader takes precedence.
   *
   */
  headerConfig?: DialogHeaderConfig<T>
  /**
   * Extra controls at the right of the header (e.g. a help button), default or
   * `headerConfig` header. Replaces the `DialogDefaultsProvider` default (`null`
   * hides it); `headerConfig.actions` wins over it. The function form receives
   * the record, `null` while it loads.
   */
  actions?: React.ReactNode | ((item: T | null) => React.ReactNode)
  /**
   * App-defined id of the help topic for this dialog, handed to the
   * `DialogDefaultsProvider` `headerActions` as `ctx.helpKey` (default and
   * `headerConfig` headers). Wins over `headerConfig.helpKey`.
   */
  helpKey?: string
  /** Extra dialog className, merged over the `size` preset (and applied to the mobile Sheet minus w-/h- utilities) */
  dialogClassName?: string
  /** Dialog height: 'auto' (default, capped at 90vh) or 'full' (`h-[min(800px,85vh)]`, body scrolls). */
  dialogHeight?: DialogHeight
  /**
   * A button beside the close button that makes the dialog fill the screen, and back. What was
   * typed stays; every opening starts in the normal size; nothing on a phone.
   * @default false
   */
  maximizable?: boolean
  /**
   * Dialog size preset.
   * - 'sm': max-w-md
   * - 'md': max-w-2xl
   * - 'lg': max-w-4xl
   * - 'xl': max-w-6xl
   * - 'full': max-w-[95vw] (default, legacy behavior)
   *
   * @default 'full'
   */
  size?: DialogSize
  /** Force desktop mode (Dialog) even on mobile - useful for wide content */
  forceDesktopMode?: boolean
  /** Optional edit action - opens EditDialog and closes ViewDialog */
  onEdit?: () => void
  /**
   * Per-record gate for the Edit button (with `onEdit`): it shows only when this
   * returns true for the viewed item, and stays hidden while it loads. The
   * ListPage passes the row edit action's `visible`/`enabled` here.
   */
  canEdit?: (item: T) => boolean
  /** Optional delete action - shows confirmation before deleting */
  onDelete?: () => Promise<void>
  /** Per-record gate for the Delete button (with `onDelete`), like `canEdit` */
  canDelete?: (item: T) => boolean
  /** Delete confirmation config (if onDelete is provided) */
  deleteConfirmation?: {
    /** String, or a function that receives the viewed item */
    title: string | ((item: T) => string)
    /** String, or a function that receives the viewed item */
    description: string | ((item: T) => string)
    /** Line under the title. String, or a function that receives the viewed item */
    subtitle?: string | ((item: T) => string)
    /** See `ConfirmActionDialog`: turns on its tinted header (`null` keeps it plain) */
    icon?: ConfirmActionDialogProps['icon']
    /** Color of the tinted header, or a function that receives the viewed item. Default: red */
    iconColor?: ColorPreset | ((item: T) => ColorPreset)
  }
  /** Delete button label (default: "Delete"). A function receives the viewed item. */
  deleteLabel?: string | ((item: T) => string)
  /** Delete button icon (default: Trash2) */
  deleteIcon?: React.ComponentType<{ className?: string }> | LucideIcon
  /**
   * Previous/next buttons beside the close button (Alt+Up / Alt+Down), for a dialog opened from
   * a list: change `id` in the callbacks. The record on screen stays until the next one loads.
   * Omit it for a record without neighbours. A `ListPage` fills it with `dialogs.view.navigation`.
   * A `renderHeader` leaves `var(--dialog-nav, 0px)` free at its right for them (and for `maximizable`).
   */
  navigation?: ViewDialogNavigation
  /**
   * "Close" in the footer. `true`: always, even with nothing to edit or delete, on a phone too;
   * `'desktop'`: the same, but on a phone only the close button of the header; `false`: on a desktop,
   * beside the other buttons, and no footer without them. Default: the app's
   * (`DialogDefaultsProvider`), else `false`.
   */
  footerClose?: boolean | 'desktop'
  /**
   * Actions of the record in the footer: the actions of a row (`visible`, `enabled`, `permission`,
   * `confirmDialog`…), at the right, or at the left with `footer: 'start'`. The record is read again
   * after one succeeds. A `ListPage` fills it with the `actionsConfig.custom` that have `footer`.
   */
  footerActions?: PortalFooterAction<T>[]
  /**
   * The row of the list, under the record for the functions of `footerActions`.
   * @internal
   */
  footerRow?: T
  /**
   * After one of `footerActions` succeeds.
   * @internal
   */
  onFooterAction?: DataTableActionsConfig<T>['onAfterAction']
  /**
   * Instead of `renderContent`: stays mounted when `navigation` goes to another record.
   * `id` is the one of the record on screen, `guard` asks about unsaved changes. Used by `ViewPortalDialog`.
   * @internal
   */
  renderBody?: (
    item: T,
    id: string,
    guard: UseUnsavedChangesGuardReturn
  ) => React.ReactNode
  /**
   * Footer instead of the Close/Edit/Delete one, once the record is loaded (`null`: none).
   * `close` is the "Close" button when `footerClose` asks for it. Used by `ViewPortalDialog`.
   * @internal
   */
  renderFooter?: (footer: {
    item: T
    close: React.ReactNode
    onDone: DataTableActionsConfig<T>['onAfterAction']
  }) => React.ReactNode
}

/**
 * ViewDialog - Universal view modal for ListPages
 *
 * Renders as Dialog on desktop, Sheet on mobile for optimal UX.
 * Fetches entity data on open, renders custom content via renderContent prop.
 *
 * @example
 * ```tsx
 * // In ListPage
 * const [viewDialogOpen, setViewDialogOpen] = useState(false)
 * const [selectedId, setSelectedId] = useState<string | null>(null)
 *
 * // Configure view action with custom handler
 * actionsConfig={{
 *   standard: {
 *     view: {
 *       icon: Eye,
 *       tooltip: 'View details',
 *       handler: (row) => {
 *         setSelectedId(row.id)
 *         setViewDialogOpen(true)
 *         return Promise.resolve({ success: true })
 *       }
 *     }
 *   }
 * }}
 *
 * // Render dialog
 * <ViewDialog
 *   id={selectedId}
 *   open={viewDialogOpen}
 *   onOpenChange={setViewDialogOpen}
 *   fetchAction={getParametro}
 *   title="Parameter Details"
 *   renderContent={(parametro) => (
 *     <DetailLayout
 *       title={parametro.nome}
 *       leftColumn={
 *         <DetailCard title="Information">
 *           <DetailField label="Code" value={parametro.codigo} />
 *           <DetailField label="Value" value={parametro.valor} />
 *         </DetailCard>
 *       }
 *     />
 *   )}
 * />
 * ```
 */
export function ViewDialog<T extends Record<string, unknown>>({
  id,
  open,
  onOpenChange,
  urlParam,
  fetchAction,
  title,
  description,
  renderContent,
  renderHeader: renderHeaderProp,
  headerConfig: headerConfigProp,
  actions,
  helpKey: helpKeyProp,
  dialogClassName,
  dialogHeight,
  maximizable,
  size = 'full',
  forceDesktopMode = false,
  onEdit,
  canEdit,
  onDelete,
  canDelete,
  deleteConfirmation,
  deleteLabel,
  deleteIcon: DeleteIcon = Trash2,
  navigation,
  renderBody,
  footerClose,
  footerActions,
  footerRow,
  onFooterAction,
  renderFooter: customFooter,
}: ViewDialogProps<T>) {
  const can = usePermissionChecker()
  const closeInFooter = useFooterClose(footerClose)
  const t = useTelamonjsT()
  const guard = useDialogGuard(urlParam)
  // Same rule as CrudDialogShell: full screen on a phone unless forced
  const isMobile = useMobileFrame(open) && !forceDesktopMode
  const helpKey = helpKeyProp ?? headerConfigProp?.helpKey
  const headerConfig =
    headerConfigProp && helpKey !== headerConfigProp.helpKey
      ? { ...headerConfigProp, helpKey }
      : headerConfigProp
  // Use renderHeader prop if provided, otherwise create from headerConfig
  const renderHeader =
    renderHeaderProp ||
    (headerConfig
      ? createHeaderRenderer(
          actions === undefined || headerConfig.actions !== undefined
            ? headerConfig
            : { ...headerConfig, actions },
          'view',
          Boolean(navigation)
        )
      : undefined)

  // Use the extracted hook for data fetching
  const { data, dataId, isLoading, error, refetch, refetchSilent } = useDialogData(
    id,
    fetchAction,
    open,
    { keepPrevious: Boolean(navigation) }
  )
  // The previous record is on screen while the next one loads (`navigation`)
  const busy = isLoading && data !== null

  const [isDeleting, setIsDeleting] = React.useState(false)
  const [confirmDialogOpen, setConfirmDialogOpen] = React.useState(false)

  const resolvedTitle = useRecordTitle(title, data, Boolean(error), 'view')

  // A gated action waits for the record: never offer what the gate would refuse
  const gate = (can: ((item: T) => boolean) | undefined) =>
    !can || (data ? can(data) : false)
  const showEdit = Boolean(onEdit) && gate(canEdit)
  const showDelete = Boolean(onDelete) && gate(canDelete)

  // Action handlers
  const handleEdit = () => {
    if (onEdit) {
      guard.guard(() => {
        onOpenChange(false) // Close ViewDialog
        onEdit() // Open EditDialog
      })
    }
  }

  const handleDeleteClick = () => {
    if (onDelete) {
      setConfirmDialogOpen(true)
    }
  }

  const executeDelete = async () => {
    if (!onDelete) return

    setIsDeleting(true)
    try {
      // Nothing asks about the changes of a deleted record, wherever `onDelete` goes
      await whileSaving(async () => onDelete())
      guard.reset()
      setConfirmDialogOpen(false)
      onOpenChange(false) // Close dialog after successful delete
    } catch (err) {
      logger.error('[ViewDialog] Delete error', {
        error: err instanceof Error ? err : String(err),
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) onOpenChange(true)
    else guard.guard(() => onOpenChange(false))
  }
  const guarded = (go: (() => void) | undefined) => go && (() => guard.guard(go))

  // Render content (shared between Dialog and Sheet)
  const content = () => {
    if (isLoading && !data) {
      return <DialogLoadingState />
    }

    if (error) {
      return <QueryErrorState error={error} onRetry={refetch} className='my-8' />
    }

    // `dataId`: a list drops `id` as the dialog starts to close, and the content stays until the end
    const recordId = dataId ?? id
    if (!data || !recordId) {
      return null
    }

    return (
      <RecordRefreshProvider refresh={refetchSilent}>
        {renderBody ? (
          renderBody(data, recordId, guard)
        ) : (
          // Another record is another content: no state left from the previous one
          <React.Fragment key={dataId}>{renderContent(data)}</React.Fragment>
        )}
      </RecordRefreshProvider>
    )
  }

  // Render footer with actions
  const renderFooter = () => {
    const alwaysClose = isMobile ? closeInFooter === true : closeInFooter !== false
    const closeButton = (
      <Button
        variant='outline'
        onClick={() => handleOpenChange(false)}
        data-testid='view-dialog-close-button'
        className={cn(isMobile && 'h-11 flex-1')}
      >
        <X className='mr-2 h-4 w-4' />
        {t('common.close')}
      </Button>
    )
    const onDone: DataTableActionsConfig<T>['onAfterAction'] = (...args) => {
      refetchSilent()
      return onFooterAction?.(...args)
    }
    const record = data && !error ? (mergeUnder(footerRow, data) ?? data) : null
    if (customFooter)
      return record && customFooter({ item: record, close: alwaysClose && closeButton, onDone })
    const { start, end } = footerActionsOf(footerActions, record, can)
    const buttons = (actions: typeof start) => record && footerButtons(actions, record, onDone)
    const hasActions = start.length + end.length > 0
    if (!showDelete && !showEdit && !hasActions && !alwaysClose) {
      return null
    }

    const resolve = (v: string | ((item: T) => string) | undefined) =>
      typeof v === 'function' ? (data ? v(data) : '') : v
    const confirmTitle =
      resolve(deleteConfirmation?.title) || t('dialog.confirmDeleteTitle')
    const confirmDescription =
      resolve(deleteConfirmation?.description) ||
      t('dialog.confirmDeleteDescription')
    const iconColor = deleteConfirmation?.iconColor
    const deleteText = resolve(deleteLabel) || t('common.delete')

    return (
      <div
        className={cn(
          'flex items-center border-t bg-muted/50',
          // Phone: one row that fits — [trash] [ Edit ...... ]
          isMobile ? 'gap-2 px-4 py-3' : 'flex-wrap justify-between gap-2 px-6 py-4'
        )}
      >
        {/* Delete button (left) and, on a desktop, the actions with `footer: 'start'` */}
        <div
          className={cn(
            isMobile && !showDelete && 'hidden',
            isMobile && hasActions && 'self-start',
            !isMobile && start.length > 0 && 'flex flex-wrap gap-2'
          )}
        >
          {showDelete ? (
            <>
              <Button
                variant='destructive'
                onClick={handleDeleteClick}
                disabled={isDeleting || isLoading}
                data-testid='view-dialog-delete-button'
                {...(isMobile && {
                  'aria-label': deleteText,
                  className: 'h-11 w-11 shrink-0 p-0',
                })}
              >
                {isMobile ? (
                  isDeleting ? (
                    <Loader2 className='h-4 w-4 animate-spin' />
                  ) : (
                    <DeleteIcon className='h-4 w-4' />
                  )
                ) : isDeleting ? (
                  <>
                    <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                    {t('dialog.deleting')}
                  </>
                ) : (
                  <>
                    <DeleteIcon className='mr-2 h-4 w-4' />
                    {deleteText}
                  </>
                )}
              </Button>
              <ConfirmActionDialog
                open={confirmDialogOpen}
                onOpenChange={setConfirmDialogOpen}
                title={confirmTitle}
                description={confirmDescription}
                subtitle={resolve(deleteConfirmation?.subtitle)}
                icon={deleteConfirmation?.icon}
                iconColor={
                  typeof iconColor === 'function' ? (data ? iconColor(data) : undefined) : iconColor
                }
                confirmText={deleteText}
                variant='destructive'
                // Closes at once: the button of the dialog shows the progress
                onConfirm={() => void executeDelete()}
                library={{ deletes: true }}
              />
            </>
          ) : (
            <div />
          )}
          {!isMobile && buttons(start)}
        </div>

        {/* Close, the actions and Edit (right). No Close on a phone, unless `footerClose`
            says so: the header's close button and Esc/back do it. */}
        <div
          className={cn(
            'flex gap-2',
            isMobile && 'flex-1',
            hasActions && ['min-w-0 flex-wrap', isMobile ? PHONE_FOOTER_ROW : 'ml-auto justify-end']
          )}
        >
          {isMobile && buttons(start)}
          {(!isMobile || alwaysClose) && closeButton}
          {buttons(end)}
          {showEdit && (
            <Button
              onClick={handleEdit}
              data-testid='view-dialog-edit-button'
              className={cn(isMobile && 'h-11 flex-1')}
            >
              <Pencil className='mr-2 h-4 w-4' />
              {t('common.edit')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const { sizeClass, heightClass } = getDialogClassName({
    size,
    height: dialogHeight,
    dialogClassName,
    hasCustomHeader: false,
  })

  // Desktop shows a clean centered status card while loading / on error
  const desktopStatus =
    error || !data
      ? { sizeClass, isLoading, error, onRetry: refetch }
      : undefined

  const hasCustomHeader = Boolean(renderHeader && data)

  return (
    <DialogGuardScope guard={guard}>
      <CrudDialogShell
        open={open}
        onOpenChange={handleOpenChange}
        title={resolvedTitle}
        description={description}
        actionsMode='view'
        actionsItem={data ?? null}
        actions={actions as HeaderActionsOverride<unknown> | undefined}
        helpKey={helpKey}
        customHeader={
          renderHeader && data ? <RecordHeader render={renderHeader} item={data} /> : undefined
        }
        forceDesktopMode={forceDesktopMode}
        sheetContentClassName={getSheetClassName(dialogClassName)}
        // Same as desktop: a custom header's content brings its own padding
        sheetBodyClassName={hasCustomHeader ? undefined : 'px-4 pt-4 pb-6'}
        dialogContentClassName={cn(
          // Always remove padding to allow full-width header/footer
          'flex flex-col !p-0 !gap-0 overflow-hidden',
          heightClass,
          sizeClass
        )}
        dialogBodyClassName={cn(
          'flex-1 min-h-0 overflow-y-auto md:flex md:flex-col',
          hasCustomHeader ? 'pt-0 pb-0' : 'px-6 pt-4 pb-6'
        )}
        dialogHeaderClassName='px-6 pt-6'
        desktopStatus={desktopStatus}
        navigation={
          navigation && {
            ...navigation,
            onPrevious: guarded(navigation.onPrevious),
            onNext: guarded(navigation.onNext),
          }
        }
        maximizable={maximizable}
        busy={busy}
        footer={renderFooter()}
      >
        {content()}
      </CrudDialogShell>
    </DialogGuardScope>
  )
}
