'use client'

import {
  useMemo,
  useContext,
  Suspense,
  lazy,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import type { CreateDialog as CreateDialogType } from '../../components/dialog/create-dialog'
import { CrudViewDialog } from '../../components/dialog/crud-view-dialog'
import { CrudEditDialog } from '../../components/dialog/crud-edit-dialog'
import {
  actionEnabled,
  actionGranted,
  actionVisible,
  tooltipLabel,
} from '../../components/data/action-access'
import { DialogParamsContext } from '../../hooks/leave-guard'
import type { DialogUrlParams } from './useDialogUrlSync'
import { useUrlDefaults } from './url-defaults'
import { resolveDialogTitle } from '../../components/dialog/resolve-dialog-title'
import { withComponent } from '../../utils/logger'
import { usePermissionChecker } from '../../providers/PermissionsProvider'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import type { ViewDialogNavigation } from '../../components/dialog/DialogNavigation'
import type {
  DialogSubmitAction,
  FormSection,
  FormActionResult,
} from '../../components/forms/AdminForm'
import type { ActionConfig, DataTableActionsConfig } from '../../types/actions'
import type {
  CrudConfigWithAnyForm,
  CrudPermissions,
  DialogsConfig,
  FormConfig,
} from '../../types/crud'

const logger = withComponent('ListPage')

// Dialogs pull AdminForm + the whole field registry; load each on first open so a
// ListPage that never opens one never pays for them.
const CreateDialog = lazy(() =>
  import('../../components/dialog/create-dialog').then(m => ({
    default: m.CreateDialog,
  }))
) as unknown as typeof CreateDialogType
/**
 * True once `open` has been true at least once. The dialog then stays mounted so
 * its exit animation and internal state behave exactly as before.
 */
function useEverOpened(open: boolean): boolean {
  const [seen, setSeen] = useState(open)
  if (open && !seen) setSeen(true)
  return seen
}

interface ListPageDialogsProps<TData> {
  dialogs: DialogsConfig<TData> | undefined
  mutations: CrudConfigWithAnyForm<TData>['mutations']
  /** Undefined for a read-only list (create/edit dialogs are already dropped) */
  form: FormConfig | undefined
  /** `config.permissions` (section saving in the portal view dialog) */
  permissions?: CrudPermissions
  /** form.sections normalized to an array (existing runtime contract) */
  formSections: FormSection[]
  /** Normalized actionsConfig (false already mapped to undefined) */
  actionsConfig: DataTableActionsConfig<TData> | undefined
  /** What runs after an action of a row: the app's callback and the refresh of the list */
  onAfterAction?: DataTableActionsConfig<TData>['onAfterAction']
  // EditDialog
  editDialogOpen: boolean
  setEditDialogOpen: (open: boolean) => void
  selectedEntityId: string | null
  /** List row behind the edit dialog (EditDialog.headerRow) */
  selectedEditRow?: TData
  fetchActionWrapper: (id: string) => Promise<TData & Record<string, unknown>>
  updateSubmitValues: (
    values: Record<string, unknown>,
    context?: { id: string }
  ) => Promise<FormActionResult<TData & Record<string, unknown>>>
  handleEditDialogSuccess: () => Promise<void>
  // ViewDialog
  viewDialogOpen: boolean
  setViewDialogOpen: (open: boolean) => void
  selectedViewEntityId: string | null
  /** List row behind the view dialog (undefined on a deep link outside the loaded page) */
  selectedViewRow?: TData
  /** Previous/next of the view dialog (`dialogs.view.navigation`) */
  viewNavigation?: ViewDialogNavigation
  handleViewDialogEdit: () => void
  handleViewDialogDelete: () => Promise<void>
  // CreateDialog
  createDialogOpen: boolean
  /** `dialogs.create.urlDefaults` of the link that opened it */
  createFromUrl?: Record<string, string>
  setCreateDialogOpen: (open: boolean) => void
  /** Before the `onSuccess` of a submit action, which may navigate */
  dropFromUrl?: () => Promise<void>
  /** The params that open the dialogs: Back takes one away, and the dialog with it */
  urlParams?: DialogUrlParams
  createSubmitValues: (
    values: Record<string, unknown>
  ) => Promise<FormActionResult<TData & Record<string, unknown>>>
  handleRefresh: () => Promise<void>
}

/**
 * ListPageDialogs - Integrated Create/Edit/View dialogs for ListPage (internal)
 *
 * Render fragment for the 3 dialogs configured via CrudConfig.dialogs. State
 * and handlers are owned by useListPageDialogs; this component only renders.
 *
 * @internal Extracted from ListPage during the god-component decomposition.
 */
export function ListPageDialogs<TData>({
  dialogs,
  mutations,
  form,
  permissions,
  formSections,
  actionsConfig,
  onAfterAction,
  editDialogOpen,
  setEditDialogOpen,
  selectedEntityId,
  selectedEditRow,
  fetchActionWrapper,
  updateSubmitValues,
  handleEditDialogSuccess,
  viewDialogOpen,
  setViewDialogOpen,
  selectedViewEntityId,
  selectedViewRow,
  viewNavigation,
  handleViewDialogEdit,
  handleViewDialogDelete,
  createDialogOpen,
  createFromUrl,
  setCreateDialogOpen,
  dropFromUrl,
  urlParams,
  createSubmitValues,
  handleRefresh,
}: ListPageDialogsProps<TData>) {
  const t = useTelamonjsT()
  const text = useText()
  // Over those of the dialog this list is in, if any
  const outerParams = useContext(DialogParamsContext)
  const dialogParams = useMemo(
    () => [
      ...outerParams,
      ...[urlParams?.view, urlParams?.edit, urlParams?.create].filter(
        name => name !== undefined
      ),
    ],
    [outerParams, urlParams]
  )
  const editMounted = useEverOpened(editDialogOpen)
  const viewMounted = useEverOpened(viewDialogOpen)
  const createMounted = useEverOpened(createDialogOpen)
  const createDefaults = useUrlDefaults(createFromUrl, formSections, dialogs?.create?.defaultValues)
  /**
   * Shape the integrated dialogs operate on. The dialog components require
   * `Record<string, unknown>` data, while TData is unconstrained — the
   * intersection keeps DialogConfig<TData> callbacks assignable.
   */
  type DialogData = TData & Record<string, unknown>

  // The view footer's delete button inherits label/icon/confirm from standard.delete
  const deleteAction = actionsConfig?.standard?.delete
  const deleteCfg = typeof deleteAction === 'object' ? deleteAction : undefined
  const confirmCfg =
    typeof deleteCfg?.confirmDialog === 'object'
      ? deleteCfg.confirmDialog
      : undefined
  const resolveItemText = (
    v: I18nText | ((item: TData) => I18nText) | undefined
  ): string | ((item: DialogData) => string) | undefined =>
    typeof v === 'function'
      ? (item: DialogData) => text(v(item)) ?? ''
      : text(v)
  const deleteViewProps = {
    deleteLabel: resolveItemText(deleteCfg?.label ?? tooltipLabel(deleteCfg?.tooltip)),
    deleteIcon: deleteCfg?.icon as
      | ComponentType<{ className?: string }>
      | undefined,
    deleteConfirmation: confirmCfg
      ? {
          title:
            resolveItemText(confirmCfg.title) ?? t('list.deleteConfirmTitle'),
          description:
            resolveItemText(confirmCfg.description) ??
            t('list.deleteConfirmDescription'),
          subtitle: resolveItemText(confirmCfg.subtitle),
          icon: confirmCfg.icon,
          iconColor: confirmCfg.iconColor,
        }
      : undefined,
  }

  // The footer follows the row action (the same rule as DataTableActions):
  // edit shows when `dialogs.edit` exists and `standard.edit !== false` (the
  // ListPage injects the row edit the same way), delete when `standard.delete`
  // is set; both honor `permission` against `userPermissions`, and `visible` /
  // `enabled` per record — against the list row, or the fetched record on a
  // deep link outside the loaded page.
  const standard = actionsConfig?.standard
  const providerCan = usePermissionChecker()
  const footerAction = (
    offered: boolean,
    action: ActionConfig<TData> | boolean | undefined
  ) => {
    const cfg = typeof action === 'object' ? action : undefined
    return {
      offered:
        offered &&
        actionGranted(
          cfg?.permission,
          actionsConfig?.userPermissions,
          actionsConfig?.can,
          providerCan
        ),
      can: cfg
        ? (item: DialogData) => {
            const row = selectedViewRow ?? (item as TData)
            return actionVisible(cfg, row) && actionEnabled(cfg, row)
          }
        : undefined,
    }
  }
  const footerEdit = footerAction(
    Boolean(dialogs?.edit) && standard?.edit !== false,
    standard?.edit
  )
  const footerDelete = footerAction(Boolean(standard?.delete), standard?.delete)

  // Checked here, with the checker of the list
  const submitActions = dialogs?.create?.submitActions
    ?.filter(a =>
      actionGranted(a.permission, actionsConfig?.userPermissions, actionsConfig?.can, providerCan)
    )
    .map(a => ({
      ...a,
      permission: undefined,
      onSuccess: async (record: TData | undefined) => {
        if (a.onSuccess && !a.keepOpen) await dropFromUrl?.()
        a.onSuccess?.(record)
      },
    })) as DialogSubmitAction<DialogData>[] | undefined

  const createContent = dialogs?.create?.renderContent

  return (
    <DialogParamsContext.Provider value={dialogParams}>
      <Suspense fallback={null}>
        {/* Integrated EditDialog */}
        {dialogs?.edit && mutations && editMounted && (
          <>
            {logger.debug('[ListPage] Rendering EditDialog', {
              id: selectedEntityId,
              open: editDialogOpen,
              title: dialogs.edit.title,
            })}
            <CrudEditDialog<TData>
              config={{ dialogs, mutations, form }}
              id={selectedEntityId}
              open={editDialogOpen}
              onOpenChange={setEditDialogOpen}
              fetchAction={fetchActionWrapper}
              onSubmitValues={updateSubmitValues}
              headerRow={selectedEditRow}
              onSuccess={handleEditDialogSuccess}
            />
          </>
        )}

        {/* ViewDialog / ViewPortalDialog (integrated modal for view action) */}
        {dialogs?.view && mutations && viewMounted && (
          <CrudViewDialog<TData>
            config={{
              dialogs,
              mutations,
              form,
              permissions,
              actionsConfig: actionsConfig && { ...actionsConfig, onAfterAction },
            }}
            row={selectedViewRow}
            id={selectedViewEntityId}
            open={viewDialogOpen}
            onOpenChange={setViewDialogOpen}
            navigation={viewNavigation}
            footer={{
              onEdit: footerEdit.offered ? handleViewDialogEdit : undefined,
              canEdit: footerEdit.can,
              onDelete: footerDelete.offered
                ? handleViewDialogDelete
                : undefined,
              canDelete: footerDelete.can,
              ...deleteViewProps,
            }}
          />
        )}

        {/* CreateDialog (integrated modal for create action) */}
        {dialogs?.create && mutations && createMounted && (
          <CreateDialog<DialogData>
            open={createDialogOpen && createDefaults.ready}
            onOpenChange={setCreateDialogOpen}
            onSubmitValues={createSubmitValues}
            sections={formSections}
            renderContent={
              createContent &&
              (api =>
                createContent({
                  ...api,
                  created: async () => {
                    await api.created()
                    await dropFromUrl?.()
                  },
                }))
            }
            validation={form?.validation}
            title={resolveDialogTitle(dialogs.create.title, text)}
            description={text(dialogs.create.description)}
            submitText={text(dialogs.create.submitText)}
            confirmSave={dialogs.create.confirmSave}
            submitActions={submitActions}
            renderHeader={
              // CreateDialog headers render without item data
              dialogs.create.renderHeader as (() => ReactNode) | undefined
            }
            headerConfig={dialogs.create.headerConfig}
            helpKey={dialogs.create.helpKey}
            size={dialogs.create.size ?? 'auto'}
            dialogClassName={dialogs.create.dialogClassName}
            dialogHeight={dialogs.create.dialogHeight}
            maximizable={dialogs.create.maximizable}
            useTabs={dialogs.create.useTabs ?? form?.useTabs}
            tabsVariant={dialogs.create.tabsVariant}
            tabsNavigation={dialogs.create.tabsNavigation}
            sectionTitles={form?.sectionTitles}
            buttonIcons={dialogs.create.buttonIcons}
            defaultValues={createDefaults.values}
            onFieldChange={form?.onFieldChange}
            onSuccess={() => {
              // The dialog closes without waiting: the refresh runs in the background and
              // its failure is only logged (the record was already created).
              handleRefresh().catch(err =>
                logger.error('[ListPage] refresh after create failed', {
                  error: err instanceof Error ? err : String(err),
                })
              )
            }}
          />
        )}
      </Suspense>
    </DialogParamsContext.Provider>
  )
}
