import { z } from 'zod'
import { FieldType } from '../../field-system/field-registry'
import type { I18nText } from '../../i18n/msg'
import type { DateLimit } from '../../field-system/date-limits'
import type { ConfirmActionDialogProps } from '../../components/dialog/confirm-action-dialog'
import type { SubListField } from '../../components/crud/sub-list'

// ============================================================================
// TYPES & INTERFACES - AdminForm
// ============================================================================

/**
 * Option interface for select/relationship fields
 *
 * @category Forms
 */
export interface IOption {
  /** Unique value for the option */
  value: string | number
  /** Display label for the option (literal or `msg()`; I18nText) */
  label: I18nText
}

/**
 * CRUD operation function types for inline CRUD fields (`type: 'crud'`).
 * They match what crud-field calls and the `crudConfig.*` signatures: the
 * submitted data comes first, the ids second.
 *
 * - create: `(data, { id: parentId })`
 * - edit:   `(data, { id: parentId, itemId })`
 * - delete: `({ id }, { parentId })` on 1:N, `({ parentId, id })` on `manyToMany`
 *
 * Resolve `true` or `{ status: 'success' | 'error', description }`.
 *
 * @category Forms
 */
export type CrudListingFn = (params?: unknown) => Promise<unknown[]>
export type CrudCreateFn = (
  data: unknown,
  params: { id: string }
) => Promise<unknown>
export type CrudEditFn = (
  data: unknown,
  params: { id: string; itemId: string }
) => Promise<unknown>
export type CrudDeleteFn = (
  params: { id: string; parentId?: string },
  ctx?: { parentId: string }
) => Promise<unknown>
/** `id` is the id of the list item; `parentId` is the id of the parent record. */
export type CrudLoadFn = (id: string, parentId?: string) => Promise<unknown>

/**
 * FormField - Configuration for a single form field
 *
 * @category Forms
 *
 * @description
 * Defines the complete configuration for a form field, including type, validation,
 * layout, and advanced features like CRUD inline editing, file uploads, and relationships.
 *
 * Supports 34 field types including text, email, date, relationship, file upload, and more.
 *
 * @example
 * Basic text field:
 * ```tsx
 * const field: FormField = {
 *   name: 'firstName',
 *   label: 'First Name',
 *   type: 'text',
 *   required: true,
 *   placeholder: 'Enter your name'
 * }
 * ```
 *
 * @example
 * Relationship field with dynamic loading:
 * ```tsx
 * const field: FormField = {
 *   name: 'userId',
 *   label: 'User',
 *   type: 'relationship',
 *   required: true,
 *   loadField: async () => {
 *     const users = await getUsers()
 *     return users.map(u => ({ value: u.id, label: u.name }))
 *   }
 * }
 * ```
 *
 * @example
 * File upload field:
 * ```tsx
 * const field: FormField = {
 *   name: 'avatar',
 *   label: 'Avatar',
 *   type: 'image',
 *   uploadFn: async (path, file) => {
 *     const url = await uploadToS3(file)
 *     return url
 *   },
 *   path: '/uploads/avatars'
 * }
 * ```
 */
export interface FormField<TValue = unknown> {
  name: string
  /**
   * Field label. `I18nText` widened (i18n) — literal strings still
   * work everywhere; a `msg('...')` ref is resolved once at the BaseForm/AdminForm
   * boundary via `useText()` before reaching the field-system renderers.
   */
  label: I18nText
  type: FieldType
  required?: boolean
  /**
   * Help text: a text, or a function of the form's current values that returns one (`undefined`
   * for none). Only this field renders again when a value changes.
   */
  description?: I18nText | ((values: Record<string, unknown>) => I18nText | undefined)
  placeholder?: I18nText
  /**
   * `boolean` fields: `true` shows a bordered row, the label and the description at the left and
   * the switch at the right, that toggles with a click anywhere on it. Default: the app's
   * (`DialogDefaultsProvider boxedSwitches`), else the label above the switch
   */
  boxed?: boolean
  // Layout properties
  span?: string
  // Advanced field properties
  /**
   * Options of a `relationship`/`multiselect`/`radio`. The select calls it with the
   * typed text, the saved value and the dependent field's value; a loader that
   * ignores them gives the same options whatever is typed. A `multiselect` passes
   * the list of saved values as the second argument, although the type says `string`.
   * A `radio` has no search: it calls it once, and again when the dependent field changes.
   */
  loadField?: (
    search?: string,
    id?: string,
    dependsOn?: string
  ) => Promise<IOption[]>
  uploadFn?: (
    path: string,
    file: File | Blob
  ) => Promise<string> | ((id: string, file: File) => Promise<string>)
  path?: string
  /**
   * `richtext` fields: uploads an image pasted, dropped or chosen in the toolbar, and resolves to
   * its address. Default: the toolbar asks for the address of an image
   */
  onUploadImage?: (file: File) => Promise<string>
  /** `fileupload` fields, and `richtext` with `onUploadImage`: the types taken (`'image/png,.pdf'`) */
  accept?: string
  /** `fileupload` fields, and `richtext` with `onUploadImage`: the largest file, in bytes. Default: 10 MB */
  maxSize?: number
  /** `fileupload` fields: one line (a button, the name, the progress, the X) instead of the drop zone */
  compact?: boolean
  /**
   * `file` fields: turns the stored value (e.g. a storage key) into the URL
   * the download button opens — sync or async (signed URL). Default: opens
   * the stored value as is. Only http(s), blob: and relative URLs are opened
   */
  resolveUrl?: (value: string) => string | Promise<string>
  Component?: ({ id }: { id: string }) => React.ReactElement
  mask?: string
  /**
   * `masked` fields: a built-in mask that wins over `mask` — `'tel'`
   * (landline/mobile by digit count), `'cpf'`, `'cnpj'`, `'cpfCnpj'` (CPF up
   * to 11 digits, CNPJ from the 12th), `'cep'`. Any other
   * value falls back to `mask`
   */
  // The `string & Record<never, never>` member keeps any string assignable
  // (pre-preset configs) while the editor still suggests the presets.
  maskType?: 'tel' | 'cpf' | 'cnpj' | 'cpfCnpj' | 'cep' | (string & Record<never, never>)
  /** `textarea` fields: visible text lines. Default: 4 */
  rows?: number
  /**
   * `float` fields: decimal places of the value (the column's scale). It decides
   * what a lone thousands separator before three digits means: pt-BR `1.500` is
   * 1500 with `scale` 0 to 2, and 1.5 with 3 or more or without `scale`.
   * `1.500,00` is 1500 either way. The value at rest is grouped only where it reads
   * back the same, so 1500 shows as `1.500` with 0 to 2 and as `1500` otherwise. It
   * does not round or limit what is typed
   */
  scale?: number
  dependsOn?: string
  focus?: boolean
  readOnly?: boolean
  /**
   * `date` and `month` fields: first/last valid day, or its month — a Date/ISO string (`'2026-03'` too), `'today'`,
   * another field's day (`{ field: 'start', offsetDays: 1 }`) or a function
   * of the form values (`v => v.emissao`). The
   * calendar disables the days outside and the form rejects a typed value
   * outside (tooSmallDate/tooBigDate), no schema rule needed
   */
  minDate?: DateLimit
  maxDate?: DateLimit
  /**
   * `date` fields: the value is a civil day, `'YYYY-MM-DD'`, never an instant,
   * so no time zone moves it (a due date, a birth date). The form reads a
   * `YYYY-MM-DD`, a midnight-UTC instant (Prisma `@db.Date`) or a `Date` and
   * hands `'YYYY-MM-DD'` to the schema and to `onSubmit`, typed or untouched.
   * Default: an instant at local noon (unchanged)
   */
  civil?: boolean
  default?: TValue
  editOnly?: boolean
  /**
   * Conditional visibility: the field renders (and validates) only while
   * this predicate returns `true` for the form's current values. Re-evaluated
   * reactively as any field changes (via `useWatch`, isolated per conditional
   * field — fields without `visibleWhen` never subscribe, so typing in one
   * field never re-renders another).
   *
   * A hidden field is dropped from both validation errors and the submitted
   * values (JSON or FormData) — the consumer's Zod schema does NOT need to
   * mark it `.optional()` for this to work. The same in the steps of a `wizard` field.
   *
   * @example
   * ```tsx
   * { name: 'percentualPPI', label: '% PPI', type: 'number',
   *   visibleWhen: values => values.aplicarCotas === true }
   * ```
   */
  visibleWhen?: (values: Record<string, unknown>) => boolean
  // CRUD field properties
  fields?: FormField[]
  /** Columns of the sub-list: `{ header, accessorKey | accessorFn, cell? }` (`SubListField`) */
  listFields?: (SubListField | FormField)[]
  manyToMany?: boolean
  listingFn?: CrudListingFn
  createFn?: CrudCreateFn
  editFn?: CrudEditFn
  deleteFn?: CrudDeleteFn
  loadFn?: CrudLoadFn
  Footer?: React.ComponentType
  validation?: z.ZodType
  // Alternative CRUD config format (used by some projects)
  crudConfig?: {
    /** Heading shown above the sub-list (I18nText; was declared but never read before 7.3) */
    title?: I18nText
    /** Copy under the heading (I18nText) */
    description?: I18nText
    columns?: unknown[]
    fields?: FormField[]
    loadData?: (params: { id: string }) => Promise<unknown[]>
    loadForEdit?: (parentId: string, itemId: string) => Promise<unknown>
    create?: (data: unknown, params: { id: string }) => Promise<unknown>
    update?: (
      data: unknown,
      params: { id: string; itemId: string }
    ) => Promise<unknown>
    /** 2nd arg `ctx.parentId` on 1:N deletes; `manyToMany` gets it inside `params` */
    delete?: (
      params: { id: string; parentId?: string },
      ctx?: { parentId: string }
    ) => Promise<unknown>
    validation?: z.ZodType
    /** Empty-state title (default: "Nenhum registro"); I18nText */
    emptyTitle?: I18nText
    /** Empty-state description; I18nText */
    emptyDescription?: I18nText
  }
}

/**
 * FormSection - Groups related fields into logical sections
 *
 * @category Forms
 *
 * @description
 * Organizes form fields into labeled sections with optional descriptions and custom grids.
 * Supports both flat field arrays and row-based field arrays for precise layout control.
 *
 * @example
 * Basic section with flat fields:
 * ```tsx
 * const section: FormSection = {
 *   label: 'Personal Information',
 *   description: 'Enter your personal details',
 *   fields: [
 *     { name: 'firstName', label: 'First Name', type: 'text' },
 *     { name: 'email', label: 'Email', type: 'email' }
 *   ]
 * }
 * ```
 *
 * @example
 * Section with row-based layout:
 * ```tsx
 * const section: FormSection = {
 *   label: 'Address',
 *   fields: [
 *     [{ name: 'street', label: 'Street', type: 'text', span: '2' }],
 *     [
 *       { name: 'city', label: 'City', type: 'text' },
 *       { name: 'state', label: 'State', type: 'text' },
 *       { name: 'zip', label: 'ZIP', type: 'text' }
 *     ]
 *   ],
 *   grid: '3'
 * }
 * ```
 */
export interface FormSection {
  /**
   * Section label: the tab's name with `useTabs`, else a heading above the
   * section's fields (shown when the form has more than one section: a single
   * section is named by the dialog or page title)
   */
  label: I18nText
  /** Fields in this section (flat or row-based) */
  fields: FormField[] | FormField[][]
  /** Optional description shown below label */
  description?: I18nText
  /** Grid columns (e.g., '2', '3', '4'). Default: '2' */
  grid?: string
  /** Only show section in edit mode (when id is present) */
  editOnly?: boolean
  /**
   * Side by side in a wide dialog or page: the sections of column 1 at the left, those of
   * column 2 at the right. Define them in that order, one after the other: a section without
   * `column`, or a `column: 1` after a `column: 2`, starts below. One column where there is no
   * room (the order defined). Ignored with `useTabs`.
   */
  column?: 1 | 2
  /**
   * Icon shown with the label (the heading, or the tab): a Lucide icon name
   * such as `'MapPin'`, resolved like the dialog header icons, or an element
   */
  icon?: React.ReactNode
  /**
   * Conditional visibility for the whole section — same semantics as
   * `FormField.visibleWhen` (reactive, hidden fields dropped from
   * validation/submit). With `useTabs` its tab goes away, and so does the tab of
   * a section whose fields are all hidden. A `wizard` field skips a step whose
   * sections are all hidden.
   */
  visibleWhen?: (values: Record<string, unknown>) => boolean
}

export interface AdminFormSections extends Array<FormSection> {}

/**
 * FormActionResult - Standardized result from Server Actions
 *
 * @category Forms
 *
 * @description
 * Type-safe result object returned by Server Actions to indicate success/failure
 * and provide data, messages, or field-level errors.
 *
 * @example
 * Success result:
 * ```tsx
 * return {
 *   success: true,
 *   data: savedUser,
 *   message: 'User created successfully'
 * }
 * ```
 *
 * @example
 * Error result with field errors:
 * ```tsx
 * return {
 *   success: false,
 *   message: 'Validation failed',
 *   errors: {
 *     email: ['Email is already taken'],
 *     password: ['Password must be at least 8 characters']
 *   }
 * }
 * ```
 */
export interface FormActionResult<TData = unknown> {
  /** Whether the operation succeeded */
  success: boolean
  /** Data returned from successful operation */
  data?: TData
  /** Success or error message */
  message?: string
  /** Field-level validation errors */
  errors?: Record<string, string[]>
}

/**
 * An extra submit button of the create dialog (`dialogs.create.submitActions`).
 *
 * @category Forms
 */
export interface DialogSubmitAction<T = Record<string, unknown>, TResult = T> {
  label: I18nText
  /**
   * Written over the form's values before validation (`{ status: 'published' }`), for this
   * submit only. A key may be a path (`'address.city'`). The zod schema has to know them.
   */
  values?: Partial<T> & Record<string, unknown>
  /**
   * After the record was created and the dialog closed: "Save and open" is
   * `r => router.push(...)`. Gets the `data` of the create mutation, `undefined` when it
   * resolves none.
   */
  // a method on purpose: `{ ...config, mutations }` may change what the create answers
  onSuccess?(record: TResult | undefined): void
  /** Hidden without it, checked as the actions of the list are */
  permission?: string | string[]
  /** The dialog stays, with the default values again and the focus on the first field */
  keepOpen?: boolean
}

/**
 * The question of `confirmSave`: the texts and the look of a `ConfirmActionDialog`. The buttons are
 * its own: confirming saves, and anything else goes back to the form.
 *
 * @category Forms
 */
export type ConfirmSaveConfig = Pick<
  ConfirmActionDialogProps,
  | 'title'
  | 'description'
  | 'subtitle'
  | 'body'
  | 'icon'
  | 'iconColor'
  | 'variant'
  | 'size'
  | 'confirmText'
  | 'cancelText'
>

/**
 * AdminFormProps - Configuration for AdminForm component
 *
 * @category Forms
 */
export interface AdminFormProps<T = Record<string, unknown>> {
  /** Flat array of form fields. Use for simple forms. Mutually exclusive with `sections`. */
  fields?: FormField[] | readonly FormField[]

  /** Array of form sections (grouped fields). Use for organized multi-section forms. Mutually exclusive with `fields`. */
  sections?: FormSection[] | readonly FormSection[]

  /** Server Action that receives FormData and returns success/error result.
   * Use for Next.js Server Actions. Mutually exclusive with `onSubmitValues`. */
  action?: (formData: FormData) => Promise<FormActionResult<T> | void>

  /**
   * Submit handler that receives typed values directly (no FormData conversion).
   * Use for React Query mutations or any JSON API. Mutually exclusive with `action`.
   */
  onSubmitValues?: (
    values: Record<string, unknown>
  ) => Promise<FormActionResult<T> | void>

  /** Initial form values for edit mode. Supports nested objects (converted to flat with dot notation). */
  data?: Partial<T>

  /** Text for submit button. Default: 'Salvar' */
  submitText?: I18nText

  /** Callback executed when user clicks Cancel button or on successful submission if no `onSuccess` callback */
  cancelAction?: () => void

  /** Index of initially active tab when using `useTabs`. Example: '0', '1', '2' */
  activeTab?: string

  /** Zod schema for client-side validation. Applied before calling Server Action. */
  validation?: z.ZodType

  /** Callback executed after successful Server Action (when result.success === true). Use for redirects or custom logic. */
  onSuccess?: (
    result: FormActionResult<T>,
    /** The one of `submitActions` that was pressed */
    submitAction?: DialogSubmitAction<T>
  ) => void | Promise<void>

  /**
   * A question before saving, only when it answers one: called with the values about to be sent,
   * after the validation and before the request, whichever the button. Cancel sends nothing and
   * leaves the form as it was.
   */
  confirmSave?: (values: Record<string, unknown>) => ConfirmSaveConfig | null | undefined

  /**
   * Submit buttons before the main one. `values` and `permission` are the form's work;
   * `onSuccess` and `keepOpen` are CreateDialog's, which offers this option to apps.
   * @internal
   */
  submitActions?: DialogSubmitAction<T>[]

  /** Entity ID for edit mode. Automatically added to FormData when present. */
  id?: string

  /** Default grid columns for field layout. Example: '2', '3', '4'. Default: '2' */
  grid?: string

  /** Enable tab navigation for sections. Shows tabs at top with section labels. */
  useTabs?: boolean

  /**
   * Look of the tabs: `'underline'` is a line under the active one, as in `ContentTabs`.
   * Default: the app's (`DialogDefaultsProvider`), else `'default'`
   */
  tabsVariant?: 'default' | 'underline'

  /**
   * `false`: the footer of a form with tabs without Previous, Next and the dots, only Cancel and the
   * submit button. Default: the app's (`DialogDefaultsProvider`), else `true`
   */
  tabsNavigation?: boolean

  /**
   * Titles of the sections: `'auto'` shows them from two sections on, `'always'` also shows the
   * title of a single one. With tabs the title is the tab's.
   * @default 'auto'
   */
  sectionTitles?: 'auto' | 'always'

  /**
   * `id` of the `<form>` element, for a submit button out of it, e.g. in the page header:
   * `<Button type='submit' form='order-form'>`, with `hideButtons` here. Not the record's: that is `id`.
   */
  formId?: string

  /** Hide submit/cancel buttons (with tabs, Previous and Next stay, unless `tabsNavigation={false}`). For a button of your own: `formId`. */
  hideButtons?: boolean

  /** `false`: the Cancel and submit buttons without their icons. Default: the app's (`DialogDefaultsProvider`), else `true` */
  buttonIcons?: boolean

  /**
   * Flush mode - removes rounded corners, shadows, and borders.
   * Use when the form is rendered inside a dialog with a custom header.
   */
  flush?: boolean

  /**
   * Extra classes merged into the footer (submit/cancel bar) container.
   * The default footer assumes the form spans the dialog edge-to-edge;
   * use this to neutralize background/padding when the form lives inside
   * a padded container or a grid column (e.g. `'bg-transparent px-0 pb-0'`).
   */
  footerClassName?: string

  /**
   * Extra classes merged into the content (fields) container. Only applies
   * in `flush` mode, where the content carries its own padding (`px-6`) —
   * use to adjust it (e.g. `'md:pl-0'` when the container already provides
   * the left spacing).
   */
  contentClassName?: string

  /**
   * Callback fired when any form field value changes.
   * Receives the changed field name, value, all values, and a setValue function.
   */
  onFieldChange?: (params: {
    field: string
    value: unknown
    values: Record<string, unknown>
    setValue: (name: string, value: unknown) => void
  }) => void | Promise<void>

  /**
   * Callback fired whenever React Hook Form's `formState.isDirty` changes.
   * Reverting every field back to its original value clears the flag
   * (`isDirty` is precise, not sticky). Use to drive an unsaved-changes
   * guard (see `useUnsavedChangesGuard`).
   */
  onDirtyChange?: (isDirty: boolean) => void
}
