'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

import { useTelamonjsT } from '../../i18n/use-t'
import { CreateForm } from '../forms/CreateForm'
import type { DialogSubmitAction, FormSection, FormActionResult } from '../forms/AdminForm'
import type { CreateDialogContentApi } from '../../types/crud'
import type { ConfirmSaveConfig } from '../../types/forms/admin-form'
import { cn } from '../../utils'
import { logger } from '../../utils/logger'
import { useDialogGuard } from '../../hooks/useUnsavedChangesGuard'
import {
  DialogSize,
  DialogHeight,
  getDialogClassName,
  getSheetClassName,
  resolveUseTabs,
  resolveDialogSize,
  withWideFormGrid,
} from '../../utils/spacing'
import type { DialogHeaderConfig } from '../../types/dialog-header'
import { createCreateHeaderRenderer } from './DialogHeaderContent'
import { formHeaderConfig } from './form-header-config'
import { createTitle } from './resolve-dialog-title'
import { DialogGuardScope } from './DialogGuardScope'
import { CrudDialogShell } from './CrudDialogShell'

const FIRST_FIELD = ['input', 'textarea', 'select', '[role=combobox]', '[role=switch]', '[role=checkbox]', '[role=radio]', '[contenteditable=true]']
  .map(field => `${field}:not([type=hidden], [tabindex="-1"], :disabled, [readonly])`)
  .join()

export interface CreateDialogProps<T extends Record<string, unknown>> {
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
  /** Server Action to create entity (FormData mode) */
  createAction?: (formData: FormData) => Promise<FormActionResult<T>>
  /** Submit handler with typed values (JSON mode) */
  onSubmitValues?: (
    values: Record<string, unknown>
  ) => Promise<FormActionResult<T> | void>
  /** Form sections configuration; none with `renderContent` */
  sections?: FormSection[] | readonly FormSection[]
  /** Content of the app in place of the form (see `dialogs.create.renderContent`) */
  renderContent?: (api: CreateDialogContentApi) => React.ReactNode
  /** Zod validation schema */
  validation?: z.ZodType
  /** Dialog title. There is no record yet: a function gets `defaultValues` (`{}` without them) */
  title: string | ((item: T) => string)
  /** Dialog description, rendered below the title (sr-only with a custom header) */
  description?: string
  /**
   * Optional custom header render function.
   * When provided, replaces the default DialogHeader with custom content.
   * Use for rich headers with icons, gradients, descriptions, etc.
   *
   * @example
   * ```tsx
   * renderHeader={() => (
   *   <div className="border-b bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4">
   *     <div className="flex items-center gap-3">
   *       <div className="rounded-full bg-blue-600 p-2">
   *         <Building className="h-5 w-5 text-white" />
   *       </div>
   *       <div>
   *         <h2 className="font-semibold">New Client</h2>
   *         <p className="text-xs text-muted-foreground">Register a new client</p>
   *       </div>
   *     </div>
   *   </div>
   * )}
   * ```
   */
  renderHeader?: () => React.ReactNode
  /**
   * Declarative header configuration.
   * Alternative to renderHeader - provides a structured way to configure
   * dialog headers with icons and static text (no item data for create).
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
  /** Optional callback after successful creation (called before dialog closes) */
  onSuccess?: () => void | Promise<void>
  /** Optional custom submit button text (default: "Criar") */
  submitText?: string
  /** A question before saving, only when it answers one (see `dialogs.create.confirmSave`) */
  confirmSave?: (values: Record<string, unknown>) => ConfirmSaveConfig | null | undefined
  /** More submit buttons, before the main one (see `dialogs.create.submitActions`) */
  submitActions?: DialogSubmitAction<T>[]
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
  /** Optional default values for form fields */
  defaultValues?: Record<string, unknown>
  /** Callback fired when any form field value changes */
  onFieldChange?: (params: {
    field: string
    value: unknown
    values: Record<string, unknown>
    setValue: (name: string, value: unknown) => void
  }) => void | Promise<void>
}

/**
 * CreateDialog - Universal create modal for ListPages
 *
 * Renders as Dialog on desktop, Sheet on mobile for optimal UX.
 * Displays CreateForm for new entity creation with validation.
 *
 * @example
 * ```tsx
 * // In ListPage
 * const [createDialogOpen, setCreateDialogOpen] = useState(false)
 *
 * // Custom "Add" button handler
 * const handleAddClick = () => {
 *   setCreateDialogOpen(true)
 * }
 *
 * // Render dialog
 * <CreateDialog
 *   open={createDialogOpen}
 *   onOpenChange={setCreateDialogOpen}
 *   createAction={createParametroAction}
 *   sections={parametrosFormSections}
 *   validation={parametrosValidation}
 *   title="New Parameter"
 *   onSuccess={() => router.refresh()}
 * />
 * ```
 */
export function CreateDialog<T extends Record<string, unknown>>({
  open,
  onOpenChange,
  urlParam,
  createAction,
  onSubmitValues,
  sections = [],
  renderContent,
  validation,
  title,
  description,
  renderHeader: renderHeaderProp,
  headerConfig,
  helpKey: helpKeyProp,
  onSuccess,
  submitText,
  confirmSave,
  submitActions,
  dialogClassName,
  dialogHeight,
  maximizable,
  size = 'auto',
  useTabs,
  sectionTitles,
  tabsVariant,
  tabsNavigation,
  buttonIcons,
  defaultValues,
  onFieldChange,
}: CreateDialogProps<T>) {
  const t = useTelamonjsT()
  const resolvedSubmitText = submitText ?? t('dialog.createSubmit')
  const resolvedTitle = createTitle(title, defaultValues) ?? t('common.create')
  // Use renderHeader prop if provided, otherwise create from headerConfig. A function title there
  // is the record's (a header shared with the view): the dialog's own title stands in for it.
  const renderHeader =
    renderHeaderProp ||
    (headerConfig
      ? createCreateHeaderRenderer(
          formHeaderConfig(
            typeof headerConfig.title === 'function' ? { ...headerConfig, title: resolvedTitle } : headerConfig,
            helpKeyProp
          )
        )
      : undefined)

  // Same discard confirmation as EditDialog: ESC/X/click-outside/Cancel on a
  // dirty form asks before throwing away what was typed.
  const guard = useDialogGuard(urlParam)

  // Check if custom header is being used
  const hasCustomHeader = Boolean(renderHeader)

  // Filter sections that will actually be rendered (exclude editOnly)
  // This matches CreateForm's filtering logic
  const visibleSections = renderContent ? [] : sections.filter(section => !section.editOnly)

  // Check if we have multiple visible sections (for tabs)
  const effectiveUseTabs = !renderContent && resolveUseTabs(
    useTabs,
    visibleSections as { fields: unknown[] | unknown[][] }[]
  )
  const formSections = withWideFormGrid(sections, {
    useTabs: effectiveUseTabs,
    size: resolveDialogSize(
      size,
      visibleSections as { fields: unknown[] | unknown[][] }[]
    ),
  })

  // `keepOpen`: a new form, so that the state inside the fields goes too
  const [formKey, setFormKey] = React.useState(0)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (formKey > 0) bodyRef.current?.querySelector<HTMLElement>(FIRST_FIELD)?.focus()
  }, [formKey])

  // Handle successful form submission
  const handleSuccess = React.useCallback(
    async (result: FormActionResult<T>, submitAction?: DialogSubmitAction<T>) => {
      // The record was created: closing must not depend on the caller's
      // post-success work (e.g. a list refresh that fails).
      try {
        await onSuccess?.()
      } catch (err) {
        logger.error(
          '[CreateDialog] onSuccess failed after a successful create',
          {
            error: err instanceof Error ? err : String(err),
          }
        )
      } finally {
        guard.reset() // created — nothing left to discard
        if (submitAction?.keepOpen) {
          setFormKey(key => key + 1)
          // The list already showed the message of the mutation, when it has one
          if (!result.message) toast.success(t('toast.itemCreated'))
        } else {
          onOpenChange(false)
        }
      }
      submitAction?.onSuccess?.(result.data)
    },
    [t, onSuccess, onOpenChange, guard]
  )

  // Handle cancel action - close dialog instead of navigating back
  const handleCancel = React.useCallback(() => {
    guard.guard(() => onOpenChange(false))
  }, [guard, onOpenChange])

  const handleShellOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) onOpenChange(true)
      else guard.guard(() => onOpenChange(false))
    },
    [guard, onOpenChange]
  )

  const { finalClassName: finalDialogClassName } = getDialogClassName({
    size,
    dialogClassName,
    height: dialogHeight,
    hasCustomHeader,
    hasMultipleSections: effectiveUseTabs,
    sections: visibleSections as { fields: unknown[] | unknown[][] }[],
  })

  return (
    <DialogGuardScope guard={guard}>
      <CrudDialogShell
        open={open}
        onOpenChange={handleShellOpenChange}
        title={resolvedTitle}
        description={description}
        actionsMode='create'
        maximizable={maximizable}
        helpKey={helpKeyProp ?? headerConfig?.helpKey}
        customHeader={renderHeader ? <>{renderHeader()}</> : undefined}
        sheetContentClassName={getSheetClassName(dialogClassName)}
        sheetTitleClassName='text-base'
        // A form of the library that is the content has its own padding on a phone
        sheetBodyClassName={renderContent && 'px-4 pt-4 pb-6 [&:has(>.contents>[data-slot=form])]:p-0'}
        dialogContentClassName={finalDialogClassName}
        dialogBodyClassName={cn(
          'flex-1 min-h-0 flex flex-col',
          // Custom header: AdminForm handles layout/padding.
          // Standard: -mx-6 px-6 mirrors the mobile sheet body — it expands the
          // scroll container to the DialogContent edges (cancelling its px-6) and
          // re-pads the content, so the AdminForm footer's full-bleed -mx-6 fits
          // the body's border-box instead of overflowing (which otherwise turned
          // overflow-y-auto into an x-scrollbar).
          !hasCustomHeader && 'overflow-y-auto -mx-6 px-6 mt-4',
          // The same room whatever the header: a form of the library (not `flush`) fits in it, with
          // its footer at the bottom
          renderContent && 'overflow-y-auto mt-0 px-6 pt-4 pb-6 [&:has([data-slot=form-footer])]:pb-0'
        )}
        wrapDesktopCustomHeader
      >
        <div ref={bodyRef} className='contents'>
          {renderContent ? (
            renderContent({ close: handleCancel, created: () => handleSuccess({ success: true }) })
          ) : (
            <CreateForm
              key={formKey}
              sections={formSections}
              action={createAction}
              onSubmitValues={onSubmitValues}
              validation={validation}
              submitText={resolvedSubmitText}
              confirmSave={confirmSave}
              submitActions={submitActions}
              onSuccess={handleSuccess}
              defaultValues={defaultValues as Partial<T>}
              cancelAction={handleCancel}
              useTabs={effectiveUseTabs}
              tabsVariant={tabsVariant}
              tabsNavigation={tabsNavigation}
              sectionTitles={sectionTitles}
              buttonIcons={buttonIcons}
              flush={hasCustomHeader}
              onFieldChange={onFieldChange}
              onDirtyChange={guard.setDirty}
            />
          )}
        </div>
      </CrudDialogShell>
    </DialogGuardScope>
  )
}
