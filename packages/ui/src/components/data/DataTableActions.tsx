'use client'

/**
 * DataTableActions Component
 *
 *
 * Renders action buttons for DataTable rows with support for standard actions
 * (view, edit, delete) and custom actions with advanced features.
 */

import { Row } from '@tanstack/react-table'
import { MoreHorizontal } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import React, { useCallback, useId, useMemo, useState } from 'react'
// IMPORTANT: import directly from the source modules, NOT from the root
// barrel ('../../'). Importing the barrel pulls the ENTIRE library (including
// eager tiptap/recharts modules) into the ListPage/DataTable runtime graph.
import { ConfirmActionDialog } from '../dialog/confirm-action-dialog'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu'
import { toast } from 'sonner'
import { wasToasted } from '../../utils/toasted-error'
import {
  ActionConfig,
  ActionContext,
  DataTableActionsConfig,
} from '../../types/actions'
import { actionEnabled, actionGranted, actionVisible } from './action-access'
import { getEntityLabel } from './entity-label'
import { MENU_FIRST, mobileDisplay, type RowActionsDisplay } from './mobile-display'
import { usePermissionChecker } from '../../providers/PermissionsProvider'
import { useActionsDisplay } from '../../providers/ListDefaultsProvider'
import { getIconFromName } from '../../utils/icon'
import { TEST_IDS, getActionAccessibilityAttrs } from '../../utils/test-ids'
import { isThenable } from '../../utils/is-thenable'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useIsMobile } from '../../hooks/use-mobile'
import { cn } from '../../utils'
import { isMessageRef, type I18nText } from '../../i18n/msg'
import { DESTRUCTIVE_ITEM } from '../../utils/destructive-item'

const DESTRUCTIVE = new Set<ActionConfig['variant']>(['destructive', 'ghost-destructive'])

// IResponse type - should be provided by the consuming application
export interface IResponse {
  status?: 'success' | 'error' | 'warning'
  title?: string
  description?: string
  variant?: 'default' | 'destructive' | 'success' | 'warning'
}

interface DataTableActionsProps<TData> {
  row: Row<TData> & {
    original: TData & {
      id: string | number | BigInt
    }
  }
  config: DataTableActionsConfig<TData>
}

const actionLabel = <TData,>({ label }: ActionConfig<TData>, row: TData) =>
  typeof label === 'function' ? label(row) : label

/** The text of the tooltip, in any of its forms; `needsOn`: only for an action that can run */
function actionTooltip<TData>({ tooltip }: ActionConfig<TData>, row: TData, text: ReturnType<typeof useText>) {
  const value = typeof tooltip === 'function' ? tooltip(row) : tooltip
  const config = typeof value === 'object' && !isMessageRef(value) ? value : undefined
  return {
    content: text(config ? config.content : (value as I18nText | undefined)),
    needsOn: !!config && !config.showWhenDisabled,
    whyOff: !!config?.showWhenDisabled,
  }
}

/**
 * Localized name of a standard action (view/edit/delete) that has no label or
 * tooltip: "Delete" alone, or "Delete <row name>" when the row has one.
 */
function standardActionName(
  t: ReturnType<typeof useTelamonjsT>,
  actionId: string,
  rowName?: string
): string | undefined {
  if (actionId !== 'view' && actionId !== 'edit' && actionId !== 'delete') return undefined
  return rowName
    ? t(`list.${actionId}RecordNamedAria`, { name: rowName })
    : t(`common.${actionId}`)
}

/**
 * Canonical action-execution logic shared by the inline ActionButton path and
 * the overflow (dropdown "...") menu path. Resolves the action (href / onClick /
 * handler), then runs success/error side effects (onSuccess, successMessage,
 * onError, errorMessage, toast) and the completion callback.
 *
 * Parameterized so it works both inside ActionButton (with loading-state
 * setters + confirm-dialog reset) and from the stateless overflow items.
 */
async function runAction<TData>({
  action,
  row,
  actionId,
  router,
  onActionComplete,
  onLoadingChange,
  ctx,
  text,
  fallbackError,
}: {
  action: ActionConfig<TData>
  row: TData & { id: string | number | BigInt }
  actionId: string
  router: ReturnType<typeof useRouter>
  onActionComplete?: (
    actionId: string,
    row: TData,
    result?: unknown
  ) => void | Promise<void>
  onLoadingChange?: (loading: boolean) => void
  /** Values of `confirmDialog.inputs` — passed on only when it declares inputs */
  ctx?: ActionContext
  text: ReturnType<typeof useText>
  fallbackError: string
}): Promise<true | string> {
  // Handlers written before `inputs` keep being called with the row alone
  const args = (arg: TData): [TData, ActionContext?] => (ctx ? [arg, ctx] : [arg])

  try {
    let result: unknown

    // Execute based on action type
    if (action.href) {
      const href =
        typeof action.href === 'function' ? action.href(row) : action.href
      router.push(href)
      return true
    }
    if (action.onClick || action.handler) {
      result = action.onClick ? action.onClick(...args(row)) : action.handler?.(...args(row))
      // Only while there is something to wait for: the button is disabled meanwhile and loses the
      // focus, which the dialog that it opened (view, edit) must find to give it back
      if (isThenable(result)) {
        onLoadingChange?.(true)
        result = await result
      }
    }

    // Handle success
    if (action.onSuccess) {
      action.onSuccess(row, result)
    }

    // Show success message
    if (action.successMessage) {
      const message =
        typeof action.successMessage === 'function'
          ? action.successMessage(row)
          : action.successMessage
      toast.success(text(message))
    }

    // Call completion callback
    if (onActionComplete) {
      await onActionComplete(actionId, row, result)
    }
    return true
  } catch (error) {
    // Callbacks expect Error; cast (not narrow) to keep passing the original
    // thrown value through unchanged.
    const err = error as Error

    // Handle error
    if (action.onError) {
      action.onError(err, row)
    }

    // Show error message
    const errorMessage = action.errorMessage
      ? typeof action.errorMessage === 'function'
        ? action.errorMessage(row, err)
        : action.errorMessage
      : err.message || fallbackError

    // useCrudMutations already toasted it (standard delete) — unless a custom errorMessage is set
    const message = text(errorMessage) ?? fallbackError
    if (action.errorMessage || !wasToasted(err)) toast.error(message)
    // The message, for a confirm dialog to keep on screen after the toast is gone
    return message
  } finally {
    onLoadingChange?.(false)
  }
}

/**
 * Confirmation of a row action: maps `action.confirmDialog` (row functions
 * resolved) onto the public ConfirmActionDialog. Shared by the inline
 * ActionButton (as its trigger) and the overflow menu (controlled, rendered
 * outside the menu content so it survives the menu closing).
 *
 * `onRun` resolves the error message on failure (also toasted): the dialog
 * then stays open showing it, so the user can retry or cancel without
 * retyping the inputs.
 */
function RowConfirmDialog<TData>({
  action,
  actionId,
  row,
  open,
  onOpenChange,
  onRun,
  children,
}: {
  action: ActionConfig<TData>
  actionId: string
  row: TData & { id: string | number | BigInt }
  open: boolean
  onOpenChange: (open: boolean) => void
  onRun: (ctx?: ActionContext) => Promise<true | string>
  children?: React.ReactNode
}) {
  const t = useTelamonjsT()
  const config =
    typeof action.confirmDialog === 'object' ? action.confirmDialog : undefined
  const inputs = config?.inputs?.length ? config.inputs : undefined
  const ofRow = <V,>(v: V | ((r: TData) => V)): V =>
    typeof v === 'function' ? (v as (r: TData) => V)(row) : v

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={ofRow(config?.title)}
      description={
        config
          ? ofRow(config.description)
          : t('dialog.confirmActionDescription')
      }
      icon={config?.icon}
      iconColor={ofRow(config?.iconColor)}
      subtitle={ofRow(config?.subtitle)}
      confirmText={config?.confirmText}
      cancelText={config?.cancelText}
      variant={config?.variant}
      size={config?.size}
      grid={config?.grid}
      inputs={inputs}
      disableUntilValid={config?.disableUntilValid}
      onConfirm={async values => {
        const result = await onRun(inputs ? { inputs: values } : undefined)
        if (result !== true) throw new Error(result)
      }}
      library={{ deletes: actionId === 'delete' }}
    >
      {children}
    </ConfirmActionDialog>
  )
}

/**
 * ActionButton - Renders a single action button with all its features
 *
 * @internal
 */
export function ActionButton<TData>({
  action,
  row,
  actionId,
  rowLabelKey,
  className,
  onActionComplete,
}: {
  action: ActionConfig<TData>
  row: TData & { id: string | number | BigInt }
  actionId: string
  rowLabelKey?: string
  className?: string
  onActionComplete?: (
    actionId: string,
    row: TData,
    result?: unknown
  ) => void | Promise<void>
}) {
  const router = useRouter()
  const t = useTelamonjsT()
  const text = useText()
  const [isLoading, setIsLoading] = useState(false)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)

  // Desestruturado para as deps dos memos: chamar action.visible(row) faria a
  // regra exhaustive-deps exigir o objeto `action` inteiro (this-binding)
  const { visible, enabled, loading, badge } = action
  const resolvedLabel = text(actionLabel(action, row))

  // Check if action is visible
  const isVisible = useMemo(() => actionVisible({ visible }, row), [visible, row])

  // Check if action is enabled
  const isEnabled = useMemo(() => actionEnabled({ enabled }, row), [enabled, row])

  // Check loading state
  const isActionLoading = useMemo(() => {
    if (loading === undefined) return isLoading
    return typeof loading === 'function' ? loading(row) : loading
  }, [loading, row, isLoading])

  // Get tooltip content
  const tooltip = actionTooltip(action, row, text)
  const tooltipContent = tooltip.needsOn && !isEnabled ? undefined : tooltip.content

  // Get badge content
  const badgeContent = useMemo(() => {
    if (!badge) return null
    return typeof badge === 'function' ? badge(row) : badge
  }, [badge, row])

  // Accessible name: label, else the tooltip text (when plain text), else the
  // localized standard action name ("Delete <row>"), else the id. The reason why it is off is no
  // name: it comes after the standard one, and stays as the description (`title`)
  const entityLabel = getEntityLabel(row, rowLabelKey)
  const isReason = !isEnabled && tooltip.whyOff
  const tooltipName = (!(isReason && standardActionName(t, actionId)) && tooltipContent) || ''
  const standardName =
    resolvedLabel || tooltipName ? undefined : standardActionName(t, actionId, entityLabel)
  const accessibleName = resolvedLabel || tooltipName || standardName || actionId

  // Generate accessibility attributes
  const accessibilityAttrs = useMemo(() => {
    // Convert BigInt to number/string for accessibility
    const entityId =
      typeof row.id === 'bigint' ? Number(row.id) : (row.id as string | number)

    // Tooltip and standard names are already complete; a label gets the row's
    // name after it, unless its function of the row says it already
    const named =
      entityLabel &&
      (resolvedLabel || accessibleName === actionId) &&
      !accessibleName.includes(entityLabel)
    return getActionAccessibilityAttrs({
      id: actionId,
      label: named ? `${accessibleName} ${entityLabel}` : accessibleName,
      entityId,
      loading: isActionLoading,
    })
  }, [actionId, accessibleName, resolvedLabel, entityLabel, row.id, isActionLoading])

  // Handle action execution (delegates to the shared runAction helper)
  const executeAction = useCallback(
    (ctx?: ActionContext) =>
      runAction({
        action,
        row,
        actionId,
        router,
        onActionComplete,
        onLoadingChange: setIsLoading,
        ctx,
        text,
        fallbackError: t('toast.unknownError'),
      }),
    [action, row, router, actionId, onActionComplete, text, t]
  )

  // Handle click with confirmation
  const handleClick = useCallback(() => {
    if (action.confirmDialog) {
      setConfirmDialogOpen(true)
    } else {
      executeAction()
    }
  }, [action.confirmDialog, executeAction])

  if (!isVisible) return null

  // Button content (hide action.icon when loading to avoid duplicate with Button's Loader2)
  const buttonContent = (
    <>
      {action.icon && !isActionLoading && <action.icon />}
      {resolvedLabel && <span className={action.icon && 'ml-1.5'}>{resolvedLabel}</span>}
      {badgeContent && (
        <Badge
          variant={action.badgeVariant || 'secondary'}
          className='ml-1.5 h-4 px-1 text-xs'
        >
          {badgeContent}
        </Badge>
      )}
    </>
  )

  // Wrap with confirmation dialog if needed
  const button = (
    <Button
      {...accessibilityAttrs}
      title={tooltipContent || accessibleName}
      data-tooltip-text={tooltipContent || undefined}
      data-help-target={action.helpTarget}
      variant={action.variant || 'ghost'}
      size={action.size || 'xs'}
      onClick={handleClick}
      disabled={!isEnabled || isActionLoading}
      loading={isActionLoading}
      className={className}
    >
      {buttonContent}
    </Button>
  )

  // A disabled button has pointer-events: none, so the hover has to land on a
  // wrapper. It stays outside AlertDialogTrigger: a click on it must not open.
  const withDisabledHint = (node: React.ReactNode) =>
    !isEnabled && tooltipContent ? (
      <span className='inline-flex' data-tooltip-text={tooltipContent}>
        {node}
      </span>
    ) : (
      node
    )

  // Wrap with confirmation dialog if needed
  if (action.confirmDialog) {
    return withDisabledHint(
      <RowConfirmDialog
        action={action}
        actionId={actionId}
        row={row}
        open={confirmDialogOpen}
        onOpenChange={setConfirmDialogOpen}
        onRun={executeAction}
      >
        {button}
      </RowConfirmDialog>
    )
  }

  return withDisabledHint(button)
}

/**
 * Main DataTableActions component
 */
export function DataTableActions<TData>({
  row,
  config,
}: DataTableActionsProps<TData>) {
  const pathname = usePathname()
  const router = useRouter()
  const t = useTelamonjsT()
  const text = useText()

  // Prepare standard actions
  const standardActions = useMemo(() => {
    const actions: Array<{ id: string; config: ActionConfig<TData> }> = []

    if (!config.standard) return actions

    // View action
    if (config.standard.view) {
      const baseViewConfig: ActionConfig<TData> =
        config.standard.view === true
          ? {
              icon: getIconFromName('eye') || undefined,
              variant: 'ghost-info' as const,
            }
          : {
              icon:
                config.standard.view.icon ||
                getIconFromName('eye') ||
                undefined,
              variant: config.standard.view.variant || ('ghost-info' as const),
              ...config.standard.view,
            }

      // Only add href if there's no handler (handler takes precedence)
      const viewConfig: ActionConfig<TData> = {
        ...baseViewConfig,
        ...(baseViewConfig.handler
          ? {}
          : {
              href: baseViewConfig.href || `${pathname}/${row.original.id}`,
            }),
      }

      actions.push({ id: 'view', config: viewConfig })
    }

    // Edit action
    if (config.standard.edit) {
      const baseEditConfig: ActionConfig<TData> =
        config.standard.edit === true
          ? {
              icon: getIconFromName('pencil') || undefined,
              variant: 'ghost-primary' as const,
            }
          : {
              icon:
                config.standard.edit.icon ||
                getIconFromName('pencil') ||
                undefined,
              variant:
                config.standard.edit.variant || ('ghost-primary' as const),
              ...config.standard.edit,
            }

      // Only add href if there's no handler (handler takes precedence)
      const editConfig: ActionConfig<TData> = {
        ...baseEditConfig,
        ...(baseEditConfig.handler
          ? {}
          : {
              href:
                baseEditConfig.href || `${pathname}/${row.original.id}/editar`,
            }),
      }

      actions.push({ id: 'edit', config: editConfig })
    }

    // Delete action
    if (config.standard.delete) {
      const deleteConfig: ActionConfig<TData> =
        config.standard.delete === true
          ? {
              icon: getIconFromName('trash2') || undefined,
              variant: 'ghost-destructive',
              confirmDialog: true,
            }
          : {
              icon:
                config.standard.delete.icon ||
                getIconFromName('trash2') ||
                undefined,
              variant: config.standard.delete.variant || 'ghost-destructive',
              confirmDialog: config.standard.delete.confirmDialog !== false,
              ...config.standard.delete,
            }
      // The standard delete's handler takes the id, not the row. Bound here, not
      // by action id: an app's own action may be named 'delete' too.
      const { handler } = deleteConfig
      actions.push({
        id: 'delete',
        config: handler
          ? {
              ...deleteConfig,
              handler: (_row, ...ctx) =>
                handler(row.original.id as unknown as TData, ...ctx),
            }
          : deleteConfig,
      })
    }

    return actions
  }, [config.standard, pathname, row.original.id])

  // Prepare custom actions
  const customActions = useMemo(() => {
    if (!config.custom) return []
    return config.custom.map(action => ({
      id: action.id,
      config: action,
      position: action.position || 'after',
    }))
  }, [config.custom])

  // Combine actions based on position
  const allActions = useMemo(() => {
    const beforeActions = customActions.filter(a => a.position === 'before')
    const afterActions = customActions.filter(a => a.position === 'after')
    const dropdownActions = customActions.filter(a => a.position === 'dropdown')

    return {
      inline: [...beforeActions, ...standardActions, ...afterActions],
      dropdown: dropdownActions,
    }
  }, [standardActions, customActions])

  // Handle action completion
  const handleActionComplete = useCallback(
    async (actionId: string, row: TData, result?: unknown) => {
      // Call global after action callback
      if (config.onAfterAction) {
        await config.onAfterAction(actionId, row, result)
      }

      // If delete action and no specific callback, refresh might be needed
      // This is handled by parent components
    },
    [config]
  )

  // Permission filtering runs once per actions config, not on every render of
  // every row; the Set makes each lookup O(1). The PermissionsProvider checker
  // applies when the config has neither `can` nor `userPermissions`.
  const providerCan = usePermissionChecker()
  const { grantedInline, grantedDropdown } = useMemo(() => {
    const granted = config.userPermissions
      ? new Set(config.userPermissions)
      : undefined
    const allowed = (action: ActionConfig<TData>) =>
      actionGranted(action.permission, granted, config.can, providerCan)
    return {
      grantedInline: allActions.inline.filter(a => allowed(a.config)),
      grantedDropdown: allActions.dropdown.filter(a => allowed(a.config)),
    }
  }, [allActions, config.userPermissions, config.can, providerCan])

  // Only what this row shows, so `maxInline` never spends a place on a hidden
  // action. hideLoneView: a view that is all it would show repeats the row click
  const { filteredInlineActions, filteredDropdownActions } = useMemo(() => {
    const visible = (a: { config: ActionConfig<TData> }) =>
      actionVisible(a.config, row.original)
    const inline = grantedInline.filter(visible)
    const dropdown = grantedDropdown.filter(visible)
    const shown = [...inline, ...dropdown]
    const loneView =
      config.hideLoneView && shown.length === 1 && shown[0].id === 'view'
    return loneView
      ? { filteredInlineActions: [], filteredDropdownActions: [] }
      : { filteredInlineActions: inline, filteredDropdownActions: dropdown }
  }, [grantedInline, grantedDropdown, config.hideLoneView, row.original])

  // Menu action awaiting confirmation. Its dialog lives outside the
  // DropdownMenu: the menu unmounts its content as soon as an item is picked.
  const [pendingConfirm, setPendingConfirm] = useState<{
    id: string
    config: ActionConfig<TData>
  } | null>(null)

  const runMenuAction = useCallback(
    (actionId: string, action: ActionConfig<TData>, ctx?: ActionContext) =>
      runAction({
        action,
        row: row.original,
        actionId,
        router,
        onActionComplete: handleActionComplete,
        ctx,
        text,
        fallbackError: t('toast.unknownError'),
      }),
    [row.original, router, handleActionComplete, text, t]
  )

  // Determine display mode: 'auto' is the menu on mobile, inline elsewhere
  const isMobile = useIsMobile()
  const ownDisplay = useActionsDisplay(config.display)
  const display: RowActionsDisplay | undefined = ownDisplay?.mode === 'auto' && isMobile ? mobileDisplay(ownDisplay) : ownDisplay
  const displayMode = display?.mode === 'dropdown' ? 'dropdown' : 'inline'
  const maxInline = display?.maxInline || 999
  const spacing = display?.spacing || 'normal'
  const mainInline =
    !!display?.mainInline && filteredInlineActions.length + filteredDropdownActions.length > 1

  // Calculate which actions to show inline vs dropdown
  const { inlineActions, overflowActions } = useMemo(() => {
    if (displayMode === 'dropdown') {
      return {
        inlineActions: [],
        overflowActions: [...filteredInlineActions, ...filteredDropdownActions],
      }
    }

    // Inline mode with max limit
    const inline = filteredInlineActions
      .filter(action => !(mainInline && MENU_FIRST.includes(action.id)))
      .slice(0, maxInline)
    const overflow = [
      ...filteredInlineActions.filter(action => !inline.includes(action)),
      ...filteredDropdownActions,
    ]

    return { inlineActions: inline, overflowActions: overflow }
  }, [displayMode, maxInline, mainInline, filteredInlineActions, filteredDropdownActions])

  // The menu's separators: between the inline actions that did not fit and its own, and where a
  // group starts (`separatorBefore`). A group whose first action is hidden starts at the next one.
  const menuOwnStart = overflowActions.length - filteredDropdownActions.length
  const groupStarts = useMemo(() => {
    const starts = new Set<string>()
    let start = false
    for (const action of [...allActions.inline, ...allActions.dropdown]) {
      start ||= !!action.config.separatorBefore
      if (!overflowActions.includes(action)) continue
      if (start) starts.add(action.id)
      start = false
    }
    return starts
  }, [allActions, overflowActions])
  const menuId = useId()

  // Calculate spacing classes
  const spacingClass =
    spacing === 'tight'
      ? 'space-x-1'
      : spacing === 'loose'
        ? 'space-x-3'
        : 'space-x-2'
  const alignmentClass =
    display?.alignment === 'left'
      ? 'justify-start'
      : display?.alignment === 'center'
        ? 'justify-center'
        : 'justify-end'

  return (
    <div className={`flex items-center ${alignmentClass} ${spacingClass}`}>
      {/* Inline actions */}
      {inlineActions.map(({ id, config: actionConfig }) => (
        // eslint-disable-next-line telamonjs-accessibility/button-accessibility -- ActionButton is a local component (not <button>/<Button>); it always renders a Button with {...accessibilityAttrs} internally
        <ActionButton
          key={id}
          action={actionConfig}
          row={row.original}
          actionId={id}
          rowLabelKey={config.rowLabelKey}
          onActionComplete={handleActionComplete}
        />
      ))}

      {/* Overflow dropdown */}
      {overflowActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant='ghost'
              size='xs'
              className='h-8 w-8 p-0'
              data-testid='row-action-menu'
              data-help-target={overflowActions.map(a => a.config.helpTarget).filter(Boolean).join(' ') || undefined}
              aria-label={t('list.moreActions')}
            >
              <MoreHorizontal className='h-4 w-4' />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            {overflowActions.map(({ id, config: actionConfig }, index) => {
              const isEnabled = actionEnabled(actionConfig, row.original)

              // The tooltip names an item without a label, unless it says why the item is off
              const tooltip = actionTooltip(actionConfig, row.original, text)
              const standardName = standardActionName(t, id)
              const isReason = !isEnabled && tooltip.whyOff
              const label =
                text(actionLabel(actionConfig, row.original)) ||
                (isReason && standardName) ||
                tooltip.content ||
                standardName ||
                id
              const whyOff = isReason && tooltip.content !== label ? tooltip.content : undefined
              const labelId = `${menuId}-${id}`
              // Convert BigInt to number/string for test ID
              const entityId =
                typeof row.original.id === 'bigint'
                  ? Number(row.original.id)
                  : (row.original.id as string | number)

              return (
                <React.Fragment key={id}>
                  {index > 0 && (index === menuOwnStart || groupStarts.has(id)) && (
                    <DropdownMenuSeparator />
                  )}
                  <DropdownMenuItem
                    data-testid={TEST_IDS.ROW_ACTION.custom(id, entityId)}
                    disabled={!isEnabled && !whyOff}
                    className={cn(DESTRUCTIVE.has(actionConfig.variant) && DESTRUCTIVE_ITEM)}
                    {...(whyOff && {
                      // not `disabled`: the arrow keys skip those, and the reason would never be read
                      'aria-disabled': true,
                      'aria-labelledby': labelId,
                      'aria-describedby': `${labelId}-off`,
                      // the item is dimmed, not the reason
                      className: 'max-w-64 flex-wrap [&>:not([data-why-off])]:opacity-50',
                    })}
                    onClick={event => {
                      // Keep the row click handler from also firing
                      event.stopPropagation()
                      if (whyOff) {
                        // Radix then leaves the menu open
                        event.preventDefault()
                      } else if (actionConfig.confirmDialog) {
                        setPendingConfirm({ id, config: actionConfig })
                      } else {
                        void runMenuAction(id, actionConfig)
                      }
                    }}
                  >
                    {actionConfig.icon && (
                      <span className='mr-2 h-4 w-4 shrink-0 [&_svg]:size-4'>
                        {React.createElement(actionConfig.icon)}
                      </span>
                    )}
                    {whyOff ? <span id={labelId}>{label}</span> : label}
                    {actionConfig.badge && (
                      <Badge
                        variant={actionConfig.badgeVariant || 'secondary'}
                        className='ml-auto h-4 px-1 text-xs'
                      >
                        {typeof actionConfig.badge === 'function'
                          ? actionConfig.badge(row.original)
                          : actionConfig.badge}
                      </Badge>
                    )}
                    {whyOff && (
                      <span
                        id={`${labelId}-off`}
                        data-why-off=''
                        className={cn('w-full text-xs text-muted-foreground', actionConfig.icon && 'pl-6')}
                      >
                        {whyOff}
                      </span>
                    )}
                  </DropdownMenuItem>
                </React.Fragment>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {pendingConfirm && (
        <RowConfirmDialog
          action={pendingConfirm.config}
          actionId={pendingConfirm.id}
          row={row.original}
          open
          onOpenChange={open => {
            if (!open) setPendingConfirm(null)
          }}
          onRun={ctx =>
            runMenuAction(pendingConfirm.id, pendingConfirm.config, ctx)
          }
        />
      )}
    </div>
  )
}
