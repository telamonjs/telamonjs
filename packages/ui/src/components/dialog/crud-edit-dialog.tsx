'use client'

import { Suspense, lazy, useCallback } from 'react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { CrudConfigWithAnyForm } from '../../types/crud'
import type { FormSection } from '../forms/AdminForm'
import type {
  EditDialog as EditDialogType,
  EditDialogProps,
} from './edit-dialog'
import { resolveDialogTitle } from './resolve-dialog-title'

// Pulls AdminForm + the field registry: load it on first render
const EditDialog = lazy(() =>
  import('./edit-dialog').then(m => ({ default: m.EditDialog }))
) as unknown as typeof EditDialogType

type DialogData<T> = T & Record<string, unknown>

export interface CrudEditDialogProps<TData> {
  /**
   * The module's CrudConfig: uses `dialogs.edit` (title, header, size, tabs,
   * locked fields), `form` (sections, validation, `useTabs` as the default,
   * `onFieldChange`) and `mutations.getForEdit` / `mutations.update`
   */
  config: Pick<CrudConfigWithAnyForm<TData>, 'dialogs' | 'mutations' | 'form'>
  id: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The query param that opens it, when the page opens it by the address. See `EditDialogProps.urlParam` */
  urlParam?: string
  /** After a successful save (refetch the record, invalidate a list) */
  onSuccess?: () => void | Promise<void>
  /** Row already in memory, merged under the fetched record for the header (EditDialog.headerRow) */
  headerRow?: TData
  /** Replaces `mutations.getForEdit` */
  fetchAction?: (id: string) => Promise<DialogData<TData>>
  /** Replaces `mutations.update.mutationFn` (ListPage routes it through its React Query mutation) */
  onSubmitValues?: EditDialogProps<DialogData<TData>>['onSubmitValues']
}

/**
 * CrudEditDialog - the edit dialog a CrudConfig declares (`dialogs.edit`),
 * standalone.
 *
 * Same dialog the ListPage opens on the "edit" row action, so a detail page
 * (or any screen) that passes the module's final config follows every
 * customization of it. Renders nothing when the config has no `dialogs.edit`.
 */
export function CrudEditDialog<TData>({
  config,
  id,
  open,
  onOpenChange,
  urlParam,
  onSuccess,
  headerRow,
  fetchAction,
  onSubmitValues,
}: CrudEditDialogProps<TData>) {
  const t = useTelamonjsT()
  const text = useText()
  const { dialogs, mutations, form } = config
  const edit = dialogs?.edit
  const getForEdit = useCallback(
    async (recordId: string): Promise<DialogData<TData>> => {
      if (!mutations.getForEdit)
        throw new Error('[CrudEditDialog] mutations.getForEdit required')
      return mutations.getForEdit(recordId) as Promise<DialogData<TData>>
    },
    [mutations]
  )
  const update = useCallback(
    async (values: Record<string, unknown>, context: { id: string }) => {
      if (!mutations.update)
        throw new Error('[CrudEditDialog] mutations.update required')
      const { success, message } = await mutations.update.mutationFn({
        id: context.id,
        data: values,
      })
      return { success, message }
    },
    [mutations]
  )
  if (!edit) return null

  return (
    <Suspense fallback={null}>
      <EditDialog<DialogData<TData>>
        id={id}
        open={open}
        onOpenChange={onOpenChange}
        urlParam={urlParam}
        fetchAction={fetchAction ?? getForEdit}
        onSubmitValues={onSubmitValues ?? update}
        sections={[form?.sections ?? []].flat() as FormSection[]}
        validation={form?.validation}
        title={resolveDialogTitle(edit.title, text)}
        description={text(edit.description)}
        renderHeader={edit.renderHeader}
        headerConfig={edit.headerConfig}
        helpKey={edit.helpKey}
        headerRow={headerRow as DialogData<TData> | undefined}
        submitText={text(edit.submitText) ?? t('common.save')}
        size={edit.size ?? 'auto'}
        dialogClassName={edit.dialogClassName}
        dialogHeight={edit.dialogHeight}
        maximizable={edit.maximizable}
        useTabs={edit.useTabs ?? form?.useTabs}
        tabsVariant={edit.tabsVariant}
        tabsNavigation={edit.tabsNavigation}
        sectionTitles={form?.sectionTitles}
        buttonIcons={edit.buttonIcons}
        lockedFields={edit.lockedFields}
        onFieldChange={form?.onFieldChange}
        confirmSave={edit.confirmSave}
        onSuccess={onSuccess}
      />
    </Suspense>
  )
}
