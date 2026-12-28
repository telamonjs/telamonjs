'use client'

import React from 'react'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu'
import { Trash2, Download, MoreHorizontal, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useTelamonjsT, useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import { ConfirmActionDialog } from '../components/dialog/confirm-action-dialog'
import { withComponent } from '../utils/logger'
import { getErrorMessage } from '../utils/error-message'
import { wasToasted } from '../utils/toasted-error'
import { actionGranted } from '../components/data/action-access'
import { usePermissionChecker } from '../providers/PermissionsProvider'
import { cn } from '../utils'
import { DESTRUCTIVE_ITEM } from '../utils/destructive-item'
import type { IconInput } from '../utils/icon'
import type { ColorPreset } from '../types/dialog-header'

const logger = withComponent('BulkActionsToolbar')

/** How long the "Undo" toast stays up (ms). */
const UNDO_TOAST_DURATION = 8000

/** What `BulkAction.preview` resolves: shown before the batch runs. */
export interface BulkActionPreview<TData = unknown> {
  /** What the batch will do (counts, totals…), rendered in the dialog. */
  summary: React.ReactNode
  /**
   * Rows the batch will skip, each with why. They are left out of `handler`.
   * `row` must be one of the objects `preview` received (matched by identity).
   */
  blocked?: Array<{ row: TData; reason: I18nText }>
}

export interface BulkAction<TData = unknown> {
  id: string
  label: I18nText
  icon?: React.ComponentType<{ className?: string }>
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost'
  /**
   * `'button'`: always a button of its own; `'menu'`: always in the "⋯" menu. Buttons that do not
   * fit go to another line. Default: `delete`, `export` and a single other action are buttons;
   * two or more others go in the menu.
   */
  display?: 'button' | 'menu'
  /**
   * Required permission (any of them). Hidden when denied by the list's
   * checker — `actionsConfig.can` / `permissions.can` / `userPermissions`, else
   * the `PermissionsProvider` — the same rule as the row actions.
   */
  permission?: string | readonly string[]
  /**
   * The question before the batch runs. With `preview` it dresses the preview dialog, whose
   * `summary` takes the place of `description`; the functions then get only the rows that will
   * run (not the blocked ones), and are not called when every row is blocked.
   */
  confirmDialog?: {
    /** The function form may return a MessageRef (e.g. ICU plural on `selectedRows.length`). */
    title: I18nText | ((selectedRows: TData[]) => I18nText)
    /** Not used with `preview` */
    description?: I18nText | ((selectedRows: TData[]) => I18nText)
    /** e.g. "Accept 2 proposals" */
    confirmText?: I18nText | ((selectedRows: TData[]) => I18nText)
    cancelText?: I18nText | ((selectedRows: TData[]) => I18nText)
    /**
     * Icon of a tinted header, which it turns on: a component or a name (see `setIconResolver`).
     * `null` keeps the plain look under `<DialogDefaultsProvider confirmHeader='tinted'>`.
     */
    icon?: IconInput | null
    /** Color of the tinted header. Default: by `variant` of the action. Never the button's */
    iconColor?: ColorPreset
    /** Line under the title, e.g. how many records */
    subtitle?: I18nText | ((selectedRows: TData[]) => I18nText)
  }
  /**
   * Runs the batch. `{ success: false }` (or a throw) is a failure; anything
   * else is a success. `batchId` is handed to `undo`. `{ cancelled: true }`
   * (the user dismissed a dialog the handler opened) is neither: no toast, no
   * refresh, and the selection stays.
   */
  handler: (
    selectedRows: TData[]
  ) => Promise<void | { success?: boolean; message?: string; batchId?: string; cancelled?: boolean }>
  /**
   * Called on click, before anything runs: its `summary` and `blocked` rows
   * open a Confirm / Cancel dialog, and only the rows not blocked reach
   * `handler`. `confirmDialog` gives that dialog its title, its icon and its
   * buttons; without it, the title is the `label`.
   */
  preview?: (selectedRows: TData[]) => Promise<BulkActionPreview<TData>>
  /** Names a blocked row in the preview dialog. Default: "Row N" (its position in the selection). */
  rowLabel?: (row: TData) => React.ReactNode
  /**
   * Reverts a successful run: the success toast gets an "Undo" button that
   * calls it with the handler's `batchId` and the rows that actually ran.
   */
  undo?: (batchId: string | undefined, rows: TData[]) => Promise<void>
}

interface PreviewState<TData> {
  action: BulkAction<TData>
  /** The selection, in order: blocked rows are named by their position in it. */
  rows: TData[]
  result: BulkActionPreview<TData>
}

interface BulkActionsToolbarProps<TData> {
  selectedCount: number
  selectedRows: TData[]
  actions: BulkAction<TData>[]
  onClearSelection?: () => void
}

export function BulkActionsToolbar<TData>({
  selectedCount,
  selectedRows,
  actions,
  onClearSelection,
}: BulkActionsToolbarProps<TData>) {
  const t = useTelamonjsT()
  const text = useText()
  const [pendingAction, setPendingAction] =
    React.useState<BulkAction<TData> | null>(null)
  const [isExecuting, setIsExecuting] = React.useState(false)
  const [loadingPreview, setLoadingPreview] = React.useState(false)
  const [preview, setPreview] = React.useState<PreviewState<TData> | null>(null)
  const providerCan = usePermissionChecker()

  if (selectedCount === 0) return null

  const toastFailure = (error: unknown, fallback: string) => {
    if (!wasToasted(error)) toast.error(getErrorMessage(error) ?? fallback)
  }

  // Touches no component state: the toast can outlive the toolbar.
  const runUndo = async (
    undo: NonNullable<BulkAction<TData>['undo']>,
    batchId: string | undefined,
    rows: TData[]
  ) => {
    try {
      await undo(batchId, rows)
      toast.success(t('list.bulkUndoSuccess'))
    } catch (error) {
      toastFailure(error, t('list.bulkUndoError'))
    }
  }

  const executeAction = async (
    action: BulkAction<TData>,
    rows: TData[] = selectedRows
  ) => {
    setIsExecuting(true)
    try {
      const result = await action.handler(rows)

      if (result?.cancelled) return
      if (result?.success === false) {
        toast.error(result.message || t('list.bulkActionError'))
      } else {
        const { undo } = action
        if (undo) {
          toast.success(
            result?.message || t('list.bulkActionDone', { count: rows.length }),
            {
              duration: UNDO_TOAST_DURATION,
              action: {
                label: t('list.bulkUndo'),
                onClick: () => void runUndo(undo, result?.batchId, rows),
              },
            }
          )
        } else {
          toast.success(result?.message || t('list.bulkActionSuccess'))
        }
        if (onClearSelection) onClearSelection()
      }
    } catch (error) {
      logger.error('Failed to execute bulk action', {
        error: error instanceof Error ? error.message : String(error),
        actionId: action.id,
        selectedCount: rows.length,
      })
      toast.error(t('list.bulkActionError'))
    } finally {
      setIsExecuting(false)
      setPendingAction(null)
      setPreview(null)
    }
  }

  const openPreview = async (
    action: BulkAction<TData>,
    load: NonNullable<BulkAction<TData>['preview']>
  ) => {
    const rows = selectedRows
    setLoadingPreview(true)
    try {
      setPreview({ action, rows, result: await load(rows) })
    } catch (error) {
      logger.error('Failed to load bulk action preview', {
        error: error instanceof Error ? error.message : String(error),
        actionId: action.id,
      })
      toastFailure(error, t('list.bulkPreviewError'))
    } finally {
      setLoadingPreview(false)
    }
  }

  const handleActionClick = (action: BulkAction<TData>) => {
    if (action.preview) {
      void openPreview(action, action.preview)
    } else if (action.confirmDialog) {
      setPendingAction(action)
    } else {
      executeAction(action)
    }
  }

  const busy = isExecuting || loadingPreview
  // ListPage resolves `permission` against the config's checker first and
  // strips it; what is left here only has the PermissionsProvider to ask.
  const visibleActions = actions.filter(a =>
    actionGranted(a.permission, undefined, undefined, providerCan)
  )
  const isStandard = (a: BulkAction<TData>) => ['delete', 'export'].includes(a.id)
  const custom = visibleActions.filter(a => !isStandard(a))
  const ordered = [...custom, ...visibleActions.filter(isStandard)]
  // Without `display`: a single custom action is a button too; two or more go in the "⋯" menu
  const inMenu = (a: BulkAction<TData>) =>
    a.display ? a.display === 'menu' : !isStandard(a) && custom.length > 1
  const buttonActions = ordered.filter(a => !inMenu(a))
  const menuActions = ordered.filter(inMenu)
  // Only an app that chose its buttons can have more than the ones that always fitted
  const wraps = visibleActions.some(a => a.display === 'button')
  const iconOf = (a: BulkAction<TData>) =>
    a.icon || (a.id === 'delete' ? Trash2 : a.id === 'export' ? Download : null)

  const blocked = preview?.result.blocked ?? []
  const blockedRows = new Set(blocked.map(b => b.row))
  const runnable = preview
    ? preview.rows.filter(row => !blockedRows.has(row))
    : []

  const confirmLook = (action: BulkAction<TData> | null) => {
    const destructive = action?.variant === 'destructive'
    return {
      variant: destructive ? ('destructive' as const) : ('default' as const),
      library: {
        deletes: action?.id === 'delete',
        plainConfirm: { className: destructive ? 'bg-destructive' : '' },
      },
    }
  }
  /** What both dialogs take from `confirmDialog`; `rows` are the ones that will run */
  const confirmTexts = ({ confirmDialog }: BulkAction<TData>, rows: TData[]) => {
    const ofRows = (value: I18nText | ((rows: TData[]) => I18nText) | undefined) =>
      typeof value === 'function' ? (rows.length > 0 ? value(rows) : undefined) : value
    return {
      title: ofRows(confirmDialog?.title),
      description: ofRows(confirmDialog?.description),
      subtitle: ofRows(confirmDialog?.subtitle),
      confirmText: ofRows(confirmDialog?.confirmText),
      cancelText: ofRows(confirmDialog?.cancelText),
      icon: confirmDialog?.icon,
      iconColor: confirmDialog?.iconColor,
    }
  }
  const previewTexts = preview && confirmTexts(preview.action, runnable)
  const pendingTexts = pendingAction && confirmTexts(pendingAction, selectedRows)

  return (
    <>
      <div className={cn('flex items-center gap-2 px-3 py-2 border rounded-lg bg-muted/50', wraps && 'min-w-0 flex-wrap')}>
        <span className='text-sm font-medium text-foreground/70'>
          {t('list.itemsSelected', { count: selectedCount })}
        </span>

        <div className={cn('flex items-center gap-1 ml-2', wraps && 'min-w-0 flex-wrap max-md:ml-0 max-md:gap-2')}>
          {buttonActions.map(action => {
            const Icon = iconOf(action)
            return (
              <Button
                key={action.id}
                variant={action.variant || 'outline'}
                size='sm'
                onClick={() => handleActionClick(action)}
                disabled={busy}
                data-testid={`bulk-action-${action.id}`}
                className={cn(wraps && 'max-w-full')}
              >
                {Icon && <Icon className='h-4 w-4 mr-1.5' />}
                {wraps ? <span className='truncate'>{text(action.label)}</span> : text(action.label)}
              </Button>
            )
          })}

          {menuActions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={busy}
                  aria-label={t('list.bulkActions')}
                >
                  <MoreHorizontal className='h-4 w-4' />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                {menuActions.map((action, index) => {
                  const Icon = iconOf(action)
                  return (
                    <React.Fragment key={action.id}>
                      {index > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuItem
                        onClick={() => handleActionClick(action)}
                        className={cn(action.variant === 'destructive' && DESTRUCTIVE_ITEM)}
                      >
                        {Icon && <Icon className='h-4 w-4 mr-2' />}
                        {text(action.label)}
                      </DropdownMenuItem>
                    </React.Fragment>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Clear selection button */}
          {onClearSelection && (
            <Button
              variant='ghost'
              size='sm'
              onClick={onClearSelection}
              disabled={busy}
              className='ml-2'
              data-testid='bulk-actions-clear-selection'
            >
              {t('list.clearSelection')}
            </Button>
          )}

          {loadingPreview && (
            <span
              role='status'
              className='flex items-center gap-1.5 ml-2 text-sm text-muted-foreground'
            >
              <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              {t('list.bulkPreviewLoading')}
            </span>
          )}
        </div>
      </div>

      {/* Preview Dialog — mounted only while open, so the toolbar of an
          action without `preview` renders exactly what it did before */}
      {preview && (
        <ConfirmActionDialog
          open
          onOpenChange={open => {
            if (!open) setPreview(null)
          }}
          {...previewTexts}
          title={previewTexts?.title || preview.action.label}
          description={preview.result.summary}
          body={
            (blocked.length > 0 || runnable.length === 0) && (
              <>
                {blocked.length > 0 && (
                  <div className='text-sm'>
                    <p className='font-medium'>
                      {t('list.bulkPreviewBlocked', { count: blocked.length })}
                    </p>
                    <ul className='mt-1 max-h-48 overflow-auto list-disc pl-5 text-muted-foreground'>
                      {blocked.map(({ row, reason }, i) => (
                        <li key={i}>
                          {preview.action.rowLabel?.(row) ??
                            t('list.bulkPreviewRow', {
                              index: preview.rows.indexOf(row) + 1,
                            })}
                          {': '}
                          {text(reason)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {runnable.length === 0 && (
                  <p className='text-sm text-red-700 dark:text-red-400'>
                    {t('list.bulkPreviewAllBlocked')}
                  </p>
                )}
              </>
            )
          }
          confirmDisabled={runnable.length === 0}
          onConfirm={() => void executeAction(preview.action, runnable)}
          {...confirmLook(preview.action)}
        />
      )}

      {/* Confirmation Dialog */}
      <ConfirmActionDialog
        open={!!pendingAction}
        onOpenChange={() => setPendingAction(null)}
        {...pendingTexts}
        title={pendingTexts?.title || t('list.bulkConfirmTitle')}
        description={pendingTexts?.description || t('list.bulkConfirmDescription')}
        onConfirm={() => {
          if (pendingAction) void executeAction(pendingAction)
        }}
        {...confirmLook(pendingAction)}
      />
    </>
  )
}
