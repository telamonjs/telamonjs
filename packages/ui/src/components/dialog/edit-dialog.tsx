'use client'

import * as React from 'react'
import { z } from 'zod'
import { useRouter } from 'next/navigation'

import { useTelamonjsT } from '../../i18n/use-t'
import { EditForm } from '../forms/EditForm'
import type { FormSection, FormActionResult } from '../forms/AdminForm'
import type { ConfirmSaveConfig } from '../../types/forms/admin-form'
import { RecordRefreshProvider } from '../../contexts/RecordRefreshContext'
import { useDialogData } from '../../hooks/useDialogData'
import { useDialogGuard } from '../../hooks/useUnsavedChangesGuard'
import { logger } from '../../utils/logger'
import {
  DialogSize,
  DialogHeight,
  getDialogClassName,
  getSheetClassName,
  resolveUseTabs,
  resolveDialogSize,
  withWideFormGrid,
} from '../../utils/spacing'
import { DialogLoadingState } from './DialogLoadingState'
import { QueryErrorState } from '../utilities/QueryErrorState'
import type { DialogHeaderConfig } from '../../types/dialog-header'
import { createHeaderRenderer } from './DialogHeaderContent'
import { formHeaderConfig } from './form-header-config'
import { useRecordTitle } from './resolve-dialog-title'
import { lockSectionFields } from './lock-section-fields'
import { DialogGuardScope } from './DialogGuardScope'
import { mergeUnder } from './merge-under'
import { CrudDialogShell } from './CrudDialogShell'
import { RecordHeader } from './RecordHeader'

export interface EditDialogProps<T extends Record<string, unknown>> {
  /** Entity ID to edit (null when dialog is closed) */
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
  /** Server Action to update entity (FormData mode) */
  updateAction?: (formData: FormData) => Promise<FormActionResult<T>>
  /**
   * Submit handler with typed values (JSON mode). `values` are the form's
   * fields only, never `id` (a whitelisted PATCH body refuses it); the record's
   * id comes apart in `context`, the same inside and outside `ListPage`.
   */
  onSubmitValues?: (
    values: Record<string, unknown>,
    context: { id: string }
  ) => Promise<FormActionResult<T> | void>
  /** Form sections configuration */
  sections: FormSection[] | readonly FormSection[]
  /** Zod validation schema */
  validation?: z.ZodType
  /** Dialog title (string or function that receives item) */
  title: string | ((item: T) => string)
  /** Dialog description, rendered below the title (sr-only with a custom header) */
  description?: string
  /**
   * Optional custom header render function.
   * When provided, replaces the default DialogHeader with custom content.
   * Use for rich headers with icons, badges, entity info, etc.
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
   *         <h2 className="font-semibold">Edit {data.nome}</h2>
   *         <p className="text-xs text-muted-foreground">#{data.codigo}</p>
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
   * App-defined id of the help topic for this dialog, handed to the
   * `DialogDefaultsProvider` `headerActions` as `ctx.helpKey` (default and
   * `headerConfig` headers). Wins over `headerConfig.helpKey`.
   */
  helpKey?: string
  /**
   * Record to feed `renderHeader`/`headerConfig` and a function `title`,
   * instead of the data fetched by `fetchAction`.
   *
   * `fetchAction` (typically `mutations.getForEdit`) resolves `TFormData` —
   * shaped for the form, which in a module with denormalized/joined display
   * fields (e.g. a related entity's name) can be a strict subset of the row
   * `T` the list already has in memory. Without `headerData`, a header that
   * reads one of those fields sees `undefined` while (or even after)
   * `fetchAction` resolves. Pass the already-known list row here to fix it —
   * the header uses it as soon as it has it, rather than waiting on
   * `fetchAction` (most visible on the mobile Sheet, whose header renders
   * before the body finishes loading — the desktop Dialog still shows the
   * loading/error card in place of any header while `fetchAction` is
   * pending). Falls back to the fetched data when omitted (existing
   * behavior, unchanged).
   *
   */
  headerData?: T
  /**
   * Row already in memory (e.g. the list row that was clicked), merged UNDER
   * the record `fetchAction` resolves to feed `renderHeader`/`headerConfig`
   * and a function `title`: the fetched record wins on every key it defines,
   * the row only fills the keys it lacks or returns as `undefined` (joined or
   * denormalized display fields `getForEdit` does not return). Before the
   * fetch resolves the header uses the row alone.
   *
   * Unlike `headerData` (which replaces the fetched record and keeps
   * priority when both are passed), this never hides fetched values.
   * `ListPage` passes the clicked row automatically.
   *
   */
  headerRow?: T
  /** Optional callback after successful update (called before dialog closes) */
  onSuccess?: () => void | Promise<void>
  /**
   * A question before saving, only when it answers one (see `dialogs.edit.confirmSave`). `item` is
   * the record the header shows: the fetched one over `headerRow`, or `headerData`.
   */
  confirmSave?: (values: Record<string, unknown>, item: T) => ConfirmSaveConfig | null | undefined
  /** Optional custom submit button text (default: common.save, "Salvar") */
  submitText?: string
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
   * - 'full': max-w-[95vw] (legacy behavior)
   * - 'auto': Computes ideal size from sections/fields (default)
   *
   * @default 'auto'
   */
  size?: DialogSize
  /**
   * Fields shown read-only in the edit (the record's parent, e.g. the invoice of
   * a payment): the create keeps them editable
   */
  lockedFields?: readonly string[]
  /**
   * Tabs for the sections. Default: automatic — tabs only with more
   * than one section and more than 20 fields; shorter forms are one page
   */
  useTabs?: boolean
  /** Look of the tabs. Default: the app's (`DialogDefaultsProvider`), else `'default'` */
  tabsVariant?: 'default' | 'underline'
  /** `false`: no Previous, Next and dots in the footer. Default: the app's (`DialogDefaultsProvider`), else `true` */
  tabsNavigation?: boolean
  /** `'always'`: the title of a single section too. Default `'auto'`: from two sections on */
  sectionTitles?: 'auto' | 'always'
  /** `false`: the Cancel and submit buttons without their icons. Default: the app's (`DialogDefaultsProvider`), else `true` */
  buttonIcons?: boolean
  /** Callback fired when any form field value changes */
  onFieldChange?: (params: {
    field: string
    value: unknown
    values: Record<string, unknown>
    setValue: (name: string, value: unknown) => void
  }) => void | Promise<void>
}

/**
 * EditDialog - Universal edit modal for ListPages
 *
 * Renders as Dialog on desktop, Sheet on mobile for optimal UX.
 * Fetches entity data on open, renders EditForm, handles success/error states.
 *
 * @example
 * ```tsx
 * // In ListPage
 * const [editDialogOpen, setEditDialogOpen] = useState(false)
 * const [selectedId, setSelectedId] = useState<string | null>(null)
 *
 * // Configure edit action with custom handler
 * actionsConfig={{
 *   standard: {
 *     edit: {
 *       icon: Pencil,
 *       tooltip: 'Edit',
 *       handler: (row) => {
 *         setSelectedId(row.id)
 *         setEditDialogOpen(true)
 *         return Promise.resolve({ success: true })
 *       }
 *     }
 *   }
 * }}
 *
 * // Render dialog
 * <EditDialog
 *   id={selectedId}
 *   open={editDialogOpen}
 *   onOpenChange={setEditDialogOpen}
 *   fetchAction={getParametro}
 *   updateAction={updateParametroAction}
 *   sections={parametrosFormSections}
 *   validation={parametrosValidation}
 *   title="Edit Parameter"
 *   onSuccess={() => router.refresh()}
 * />
 * ```
 */
export function EditDialog<T extends Record<string, unknown>>({
  id,
  open,
  onOpenChange,
  urlParam,
  fetchAction,
  updateAction,
  onSubmitValues,
  sections,
  validation,
  title,
  description,
  renderHeader: renderHeaderProp,
  headerConfig,
  helpKey: helpKeyProp,
  headerData,
  headerRow,
  onSuccess,
  confirmSave,
  submitText,
  dialogClassName,
  dialogHeight,
  maximizable,
  size = 'auto',
  useTabs,
  sectionTitles,
  tabsVariant,
  tabsNavigation,
  buttonIcons,
  onFieldChange,
  lockedFields,
}: EditDialogProps<T>) {
  const t = useTelamonjsT()
  const resolvedSubmitText = submitText ?? t('common.save')
  // Use renderHeader prop if provided, otherwise create from headerConfig
  const renderHeader =
    renderHeaderProp ||
    (headerConfig
      ? createHeaderRenderer(formHeaderConfig(headerConfig, helpKeyProp), 'edit')
      : undefined)
  const router = useRouter()
  const guard = useDialogGuard(urlParam)

  // Use the extracted hook for data fetching
  // refetchSilent: a nested CrudField calls this after creating/editing/deleting
  // a row — without reloading the record, the header counters go stale.
  // Silent because the form cannot be unmounted mid-edit.
  const { data, dataId, isLoading, error, refetch, refetchSilent } = useDialogData(
    id,
    fetchAction,
    open
  )

  // Record used to feed the header/title — headerData when provided
  // (replaces the fetch), else the fetched record with headerRow filling the
  // keys it lacks. See the `headerData`/`headerRow` prop docs.
  const headerSource = React.useMemo(
    () => headerData ?? mergeUnder<T>(headerRow, data ?? undefined),
    [headerData, headerRow, data]
  )

  // A function waits for the record (a deep link has no list row)
  const resolvedTitle = useRecordTitle(title, headerSource, Boolean(error), 'edit')

  const handleSuccess = React.useCallback(
    async (_result: FormActionResult<T>) => {
      // Call user's onSuccess callback — a failure there (e.g. list refresh)
      // must not keep an already-saved dialog open.
      try {
        await onSuccess?.()
      } catch (err) {
        logger.error('[EditDialog] onSuccess failed after a successful save', {
          error: err instanceof Error ? err : String(err),
        })
      }

      // Refresh router cache
      router.refresh()

      // Saved successfully — nothing left to discard.
      guard.reset()

      // Close dialog
      onOpenChange(false)
    },
    [onSuccess, router, onOpenChange, guard]
  )

  // AdminForm adds the record's `id` to the values it submits in edit mode:
  // strip it here, the one place every caller of EditDialog goes through, and
  // pass it apart. ListPage reads it from `context`; a detail page already has it.
  const submitValues = React.useMemo(
    () =>
      onSubmitValues && id
        ? (values: Record<string, unknown>) => {
            const { id: _id, ...fields } = values
            return onSubmitValues(fields, { id })
          }
        : undefined,
    [onSubmitValues, id]
  )

  const handleCancel = React.useCallback(() => {
    guard.guard(() => onOpenChange(false))
  }, [guard, onOpenChange])

  // Wraps the shell's onOpenChange: opening is always allowed; closing
  // (ESC, click outside, the X button) is routed through the same guard as
  // the Cancel button, so a dirty form can't be discarded silently.
  const handleShellOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        onOpenChange(nextOpen)
      } else {
        guard.guard(() => onOpenChange(false))
      }
    },
    [guard, onOpenChange]
  )

  // Check if custom header is being used (requires data for renderHeader(data))
  const hasCustomHeader = Boolean(renderHeader && headerSource)

  // Check if we have multiple sections (for tabs)
  const effectiveUseTabs = resolveUseTabs(
    useTabs,
    sections as { fields: unknown[] | unknown[][] }[]
  )

  const formSections = React.useMemo(
    () =>
      withWideFormGrid(lockSectionFields(sections, lockedFields), {
        useTabs: effectiveUseTabs,
        size: resolveDialogSize(
          size,
          sections as { fields: unknown[] | unknown[][] }[]
        ),
      }),
    [sections, lockedFields, effectiveUseTabs, size]
  )

  // Render content (shared between Dialog and Sheet)
  const renderFormContent = () => {
    if (isLoading) {
      return <DialogLoadingState />
    }

    if (error) {
      return <QueryErrorState error={error} onRetry={refetch} className='my-8' />
    }

    // `dataId`: a list drops `id` as the dialog starts to close, and the content stays until the end
    const recordId = id ?? dataId
    if (!data || !recordId) {
      return null
    }

    return (
      <RecordRefreshProvider refresh={refetchSilent}>
        <EditForm
          id={recordId}
          data={data}
          sections={formSections}
          action={updateAction}
          onSubmitValues={submitValues}
          validation={validation}
          submitText={resolvedSubmitText}
          cancelAction={handleCancel}
          onSuccess={handleSuccess}
          confirmSave={confirmSave && (values => confirmSave(values, headerSource ?? data))}
          useTabs={effectiveUseTabs}
          tabsVariant={tabsVariant}
          tabsNavigation={tabsNavigation}
          sectionTitles={sectionTitles}
          buttonIcons={buttonIcons}
          flush={hasCustomHeader}
          onFieldChange={onFieldChange}
          onDirtyChange={guard.setDirty}
        />
      </RecordRefreshProvider>
    )
  }

  const { sizeClass, finalClassName: finalDialogClassName } =
    getDialogClassName({
      size,
      dialogClassName,
      height: dialogHeight,
      hasCustomHeader,
      hasMultipleSections: effectiveUseTabs,
      sections: sections as { fields: unknown[] | unknown[][] }[],
    })

  // Desktop shows a clean centered status card while loading / on error
  const desktopStatus =
    isLoading || error || !data
      ? { sizeClass, isLoading, error, onRetry: refetch }
      : undefined

  return (
    <DialogGuardScope guard={guard}>
      <CrudDialogShell
        open={open}
        onOpenChange={handleShellOpenChange}
        title={resolvedTitle}
        description={description}
        actionsMode='edit'
        maximizable={maximizable}
        actionsItem={headerSource ?? null}
        helpKey={helpKeyProp ?? headerConfig?.helpKey}
        customHeader={
          renderHeader && headerSource ? (
            <RecordHeader render={renderHeader} item={headerSource} />
          ) : undefined
        }
        sheetContentClassName={getSheetClassName(dialogClassName)}
        // The form brings its own padding; loading/error states get some
        sheetBodyClassName={data ? undefined : 'px-4'}
        sheetTitleClassName='text-base'
        dialogContentClassName={finalDialogClassName}
        dialogBodyClassName={
          hasCustomHeader
            ? 'flex-1 min-h-0 flex flex-col' // AdminForm manages scroll/padding via flush; flex-col + min-h-0 let it shrink under max-h
            : // -mx-6 px-6 mirrors the mobile sheet body so the AdminForm footer's
              // full-bleed -mx-6 fits the body's border-box (no x-overflow scrollbar).
              'flex-1 overflow-y-auto -mx-6 px-6 mt-4'
        }
        wrapDesktopCustomHeader
        desktopStatus={desktopStatus}
      >
        {renderFormContent()}
      </CrudDialogShell>
    </DialogGuardScope>
  )
}
