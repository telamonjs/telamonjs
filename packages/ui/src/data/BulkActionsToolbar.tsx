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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog'
import { Trash2, Download, MoreHorizontal, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useTelamonjsT, useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import { withComponent } from '../utils/logger'
import { getErrorMessage } from '../utils/error-message'
import { wasToasted } from '../utils/toasted-error'
import { actionGranted } from '../components/data/action-access'
import { usePermissionChecker } from '../providers/PermissionsProvider'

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
   * Required permission (any of them). Hidden when denied by the list's
   * checker — `actionsConfig.can` / `permissions.can` / `userPermissions`, else
   * the `PermissionsProvider` — the same rule as the row actions.
   */
  permission?: string | readonly string[]
  /** Ignored when `preview` is set: the preview dialog is the confirmation. */
  confirmDialog?: {
    /** The function form may return a MessageRef (e.g. ICU plural on `selectedRows.length`). */
    title: I18nText | ((selectedRows: TData[]) => I18nText)
    description: I18nText | ((selectedRows: TData[]) => I18nText)
    confirmText?: I18nText
    cancelText?: I18nText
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
   * `handler`. Takes precedence over `confirmDialog`.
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
  // Standard actions (shown as buttons)
  const standard = visibleActions.filter(a =>
    ['delete', 'export'].includes(a.id)
  )
  const custom = visibleActions.filter(
    a => !['delete', 'export'].includes(a.id)
  )
  // A single custom action is a button too; two or more go in the "⋯" menu
  const standardActions = custom.length === 1 ? [...custom, ...standard] : standard
  const customActions = custom.length === 1 ? [] : custom

  const blocked = preview?.result.blocked ?? []
  const blockedRows = new Set(blocked.map(b => b.row))
  const runnable = preview
    ? preview.rows.filter(row => !blockedRows.has(row))
    : []

  return (
    <>
      <div className='flex items-center gap-2 px-3 py-2 border rounded-lg bg-muted/50'>
        <span className='text-sm font-medium text-muted-foreground'>
          {t('list.itemsSelected', { count: selectedCount })}
        </span>

        <div className='flex items-center gap-1 ml-2'>
          {/* Standard actions as buttons */}
          {standardActions.map(action => {
            const Icon =
              action.icon ||
              (action.id === 'delete' ? Trash2 : action.id === 'export' ? Download : null)
            return (
              <Button
                key={action.id}
                variant={action.variant || 'outline'}
                size='sm'
                onClick={() => handleActionClick(action)}
                disabled={busy}
                data-testid={`bulk-action-${action.id}`}
              >
                {Icon && <Icon className='h-4 w-4 mr-1.5' />}
                {text(action.label)}
              </Button>
            )
          })}

          {/* Custom actions in dropdown */}
          {customActions.length > 0 && (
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
                {customActions.map((action, index) => {
                  const Icon = action.icon
                  return (
                    <React.Fragment key={action.id}>
                      {index > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuItem
                        onClick={() => handleActionClick(action)}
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
        <AlertDialog
          open
          onOpenChange={open => {
            if (!open) setPreview(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{text(preview.action.label)}</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div>{preview.result.summary}</div>
              </AlertDialogDescription>
            </AlertDialogHeader>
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
              <p className='text-sm text-destructive'>
                {t('list.bulkPreviewAllBlocked')}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isExecuting}>
                {t('common.cancel')}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => executeAction(preview.action, runnable)}
                disabled={isExecuting || runnable.length === 0}
                className={
                  preview.action.variant === 'destructive' ? 'bg-destructive' : ''
                }
              >
                {t('common.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Confirmation Dialog */}
      <AlertDialog
        open={!!pendingAction}
        onOpenChange={() => setPendingAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.confirmDialog?.title
                ? typeof pendingAction.confirmDialog.title === 'function'
                  ? text(pendingAction.confirmDialog.title(selectedRows))
                  : text(pendingAction.confirmDialog.title)
                : t('list.bulkConfirmTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.confirmDialog?.description
                ? typeof pendingAction.confirmDialog.description === 'function'
                  ? text(pendingAction.confirmDialog.description(selectedRows))
                  : text(pendingAction.confirmDialog.description)
                : t('list.bulkConfirmDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isExecuting}>
              {text(pendingAction?.confirmDialog?.cancelText) || t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingAction) {
                  executeAction(pendingAction)
                }
              }}
              disabled={isExecuting}
              className={
                pendingAction?.variant === 'destructive' ? 'bg-destructive' : ''
              }
            >
              {text(pendingAction?.confirmDialog?.confirmText) || t('common.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
