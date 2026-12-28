/**
 * `@telamonjs/cli/module` — the types of a `telamonjs generate module`
 * definition and the identity helpers that give them to an editor.
 *
 * Nothing here runs at generation time beyond returning its argument: the CLI
 * validates a definition itself (with errors naming the file and the key).
 * Keep this file free of imports — the CLI loads definitions against its own
 * copy of it.
 */

/** Extra keys a preset reads from `meta`. Augment it in the app, never in a published package:
 *
 * ```ts
 * declare module '@telamonjs/cli/module' {
 *   interface ModuleMeta { scope?: 'tenant' | 'global' }
 * }
 * ```
 */
export interface ModuleMeta {}

/** Every field type a definition accepts. */
export type ModuleFieldType = 'text' | 'date' | 'datetime' | 'boolean' | 'int' | 'decimal' | 'money' | 'coordinate' | 'enum' | 'json' | 'ref'

/** Keys every field type shares. Labels are in the app's source language. */
export interface FieldBase {
  label: string
  /** Default `false`: required. */
  optional?: boolean
  /** Form help text. */
  description?: string
  /** The form input's placeholder, showing the expected format (e.g. `'00000-000'`). Not on a `boolean`. */
  placeholder?: string
  hidden?: Array<'list' | 'form'>
}

/** `String`. Trimmed; an optional empty value is stored as `null`. */
export interface TextField extends FieldBase {
  type: 'text'
  /** Regular expression source, checked after `transform`. */
  pattern?: string
  maxLength?: number
  transform?: 'upper' | 'lower'
  default?: string
}

/** `DateTime @db.Date`, on the wire a `'YYYY-MM-DD'` string, never a `Date`. */
export interface DateField extends FieldBase {
  type: 'date'
  /** `'YYYY-MM-DD'`. */
  default?: string
}

/** `DateTime @db.Timestamptz(3)`, on the wire an ISO 8601 string with an offset (answered in UTC, `Z`). */
export interface DateTimeField extends FieldBase {
  type: 'datetime'
}

export interface BooleanField extends FieldBase {
  type: 'boolean'
  default?: boolean
  /** A switch has no placeholder. */
  placeholder?: never
}

/** `Int` (int4 range, or `min`/`max`). */
export interface IntField extends FieldBase {
  type: 'int'
  min?: number
  max?: number
  default?: number
}

/** `Decimal @db.Decimal(precision, scale)`, default `(14, 2)`; a `number` on the wire. */
export interface DecimalField extends FieldBase {
  type: 'decimal'
  precision?: number
  scale?: number
  /** Default: the largest value the precision holds, negated for `min`. */
  min?: number
  max?: number
  default?: number
}

/**
 * Integer cents in an `Int` (int4: up to 21,474,836.47), a `number` of cents on
 * the wire; the web edits and shows units. `min`, `max` and `default` are cents.
 */
export interface MoneyField extends FieldBase {
  type: 'money'
  /** ISO 4217 code of the list and detail cells. Default: the app's (`TelamonjsI18nProvider`). */
  currency?: string
  min?: number
  max?: number
  default?: number
}

/** `Decimal @db.Decimal(9, 6)`, ±90 for `lat`, ±180 for `lng`. */
export interface CoordinateField extends FieldBase {
  type: 'coordinate'
  axis: 'lat' | 'lng'
}

/** Stored as `String` and validated against `values` (a new value needs no migration). */
export interface EnumField extends FieldBase {
  type: 'enum'
  /** Stored value → label. The single source of the option list and its labels. */
  values: Record<string, string>
  multiple?: false
  default?: string
  open?: ModuleOpenEnum
}

/** Where an open enum's options come from. */
export interface ModuleOptionsLoader {
  /** The import line in `config.tsx`, e.g. `import { colorOptions } from '@/components/colors'`. */
  import: string
  /**
   * An expression, e.g. `colorOptions`: a function `(search: string, saved: string[])`
   * that resolves `{ value, label }[]`. `saved` is always a list: the saved value of a
   * select, those of a `multiple` field, the filter's selection, or empty.
   */
  loader: string
}

/**
 * An `enum` whose `values` are only the ones the app ships with (the list in the
 * domain file, the default, their labels): the app creates others at runtime, so it
 * checks a value and lists them. A label is still the message
 * `<module>.options.<field>.<value>`; the app adds those of its own values (without
 * one, the value itself shows).
 */
export interface ModuleOpenEnum {
  /**
   * The DTO check that replaces the closed list; it must accept the `values` too. With
   * `multiple` it decorates the whole array: write `{ each: true }` in it.
   */
  validator: FieldKindValidator
  /** The options of the form field, and of the list filter without `filterOptions`. */
  options: ModuleOptionsLoader
  /** The options of the list filter, when they differ (values no longer offered in the form, say). */
  filterOptions?: ModuleOptionsLoader
}

/**
 * Several values of the list: `String[]`, an array on the wire, never null
 * (`optional` means it may be empty). A multiselect in the form.
 */
export interface MultiEnumField extends FieldBase {
  type: 'enum'
  values: Record<string, string>
  multiple: true
  default?: string[]
  open?: ModuleOpenEnum
}

/**
 * `Json`, any JSON value (`unknown` on the wire). Edited as JSON text in a
 * textarea; left out of the list columns unless `list.columns` names it.
 */
export interface JsonField extends FieldBase {
  type: 'json'
}

/**
 * Many-to-one to a parent: a `<field>Id` column plus the relation. `module` names
 * the parent's definition; a parent without one (a hand-written model) also
 * needs `model`, `client` and `display`. A ref to the module itself (a tree)
 * must be `optional`: the first row has no parent.
 */
export interface RefField extends FieldBase {
  type: 'ref'
  module: string
  model?: string
  client?: string
  display?: string
}

export type ModuleField =
  | TextField
  | DateField
  | DateTimeField
  | BooleanField
  | IntField
  | DecimalField
  | MoneyField
  | CoordinateField
  | EnumField
  | MultiEnumField
  | JsonField
  | RefField
  | KindField

export type ModuleFields = Record<string, ModuleField>

export interface ModuleUnique<K extends string = string> {
  /** Definition field names or server columns; a `ref` expands to its `<field>Id` column. */
  fields: K[]
  /** Answered with 409 when the constraint is violated. */
  message: string
  /**
   * A partial unique: it holds only for the rows with these values, e.g.
   * `{ status: 'active' }` (a field or server column → a value, `null` for IS NULL).
   * Needs `previewFeatures = ["partialIndexes"]` in the schema's generator block.
   */
  where?: Partial<Record<K, string | number | boolean | null>>
}

/** Color of the dot next to a status button, matching the badge of the same tone. */
export type ModuleStatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'purple'

/**
 * A status-like `enum` (or `boolean`) filter drawn as buttons with a row count
 * each, instead of a select. The URL keeps the choice (`?<field>=<group or value>`).
 * A boolean's values are `'true'` and `'false'`, named by `labels`, with no
 * `groups` nor `more`.
 *
 * The buttons are, in order: every group, then every value that is in no group
 * and not in `more`, then "All" LAST. A `more` value is listed in the Filters
 * panel and shown as a removable chip while active. Counts come from the API
 * (`GET /<name>/<field>-counts`, a `groupBy` under the list's other filters),
 * a group's count is the sum of its values.
 */
export interface ModuleListStatus<K extends string = string> {
  /** A single (not `multiple`) `enum` field or a `boolean`, also listed in `list.filters`. */
  field: K
  /** A boolean only (required there): the label of each value, in button order, e.g. `{ true: 'Active', false: 'Inactive' }`. */
  labels?: { true: string; false: string }
  /**
   * Named slices of values, one button each: group id → label and values, e.g.
   * `{ active: { label: 'In progress', values: ['draft', 'sent'] } }`. The id
   * is what the URL and the API receive (`?status=active`, the API expands
   * it), so it must not be an enum value nor `all`. A value is in one group.
   */
  groups?: Record<string, { label: string; values: string[] }>
  /** The group or value the list opens on (the "action" slice). Default: none, the list opens on "All". */
  default?: string
  /** Rare values (in no group): out of the button bar, in the Filters panel. */
  more?: string[]
  /** Dot color per value or group id (a group's dot is its own entry). Default: no dot. */
  tones?: Record<string, ModuleStatusTone>
  /** Text of the button that shows every row, e.g. `'All orders'` (source-language text, like the labels). Default: the library's "All". */
  allLabel?: string
}

/**
 * A list filter that is not a field: `type: 'boolean'` (yes or no, sent as
 * `'true'`/`'false'`) or `options` (value → label, one of them is sent).
 */
export type ModuleExtraFilter =
  | { label: string; type: 'boolean'; options?: never }
  | { label: string; options: Record<string, string>; type?: never }

export interface ModuleList<K extends string = string> {
  /** Default: every field but `json` ones and those hidden from the list, in order. */
  columns?: K[]
  /** Text fields. Default: every text field. */
  search?: K[]
  /** Default: `createdAt desc`. */
  sort?: { by: K | 'createdAt' | 'updatedAt'; order: 'asc' | 'desc' }
  /**
   * `ref`, `enum` or `boolean` fields: a query parameter and a control each, kept in the
   * URL (reload and pasted links keep the list state). Without `status` each is
   * a toolbar select; with it, `status.field` becomes buttons and the others
   * go in the Filters panel as removable chips. `toolbarFilters` chooses instead.
   *
   * Also `date` and `datetime` fields and `createdAt`: a date range of the
   * Filters panel (needs `@telamonjs/ui` >= 1.62.0), `?<field>From=` and
   * `?<field>To=` (`createdFrom`, `createdTo`), both ends inclusive.
   */
  filters?: Array<K | 'createdAt'>
  /**
   * The names of `filters` in sight: a select each in the toolbar, in this order, after the
   * `status` buttons; the others go in the Filters panel. Same URL parameter either way, and a
   * select has no chip: it shows its own value. In a narrow window the selects move into the
   * panel. Not `status.field` nor a date. A `ref` here offers its first 100 options (the panel
   * searches on the server). Needs `@telamonjs/ui` >= 1.77.0. Default: see `filters`.
   */
  toolbarFilters?: K[]
  /**
   * Filters that are not a field, by query parameter name: `{ expiring: { label:
   * 'Expiring', type: 'boolean' } }`. Each is in the Filters panel, in the URL
   * and a removable chip while active. The generated service checks the value
   * (400) and leaves the rule to the app: `listWhere` of the owned service reads
   * `query.expiring` and returns the condition. A filter `listWhere` does not
   * read answers 501, so it never looks applied while it does nothing.
   */
  extraFilters?: Record<string, ModuleExtraFilter>
  /** Draws one enum filter as status buttons with counts (see `ModuleListStatus`). */
  status?: ModuleListStatus<K>
  /**
   * The list's empty state. `title` and `description` are source-language text,
   * like the labels; `icon` is a name from the app's icon registry. Default: the
   * library's generic texts, and the module's icon (`menu.icon`, else the
   * parent's) in any case.
   */
  empty?: { title: string; description?: string; icon?: string }
  /**
   * A fixed note in the list's status bar, after the row count (source-language
   * text, like the labels), on the list page and in a parent's tab. Not with `reorder`.
   */
  footer?: string
  /**
   * Rows ordered by dragging them in the list (needs `@telamonjs/ui` >= 1.60.0).
   * `field`: a required `int`, the position the server writes (0..n-1, a new row
   * goes last); out of the form and the DTOs, still on the wire, a column only
   * when `columns` names it. `within`: a required `ref` of `filters`, the parent
   * the order lives inside (the stages of one pipeline): the list page drags
   * once filtered by it, the parent's tab always. The API gets `PATCH
   * /<name>/reorder` with every id of the group in the new order. Default sort:
   * `field asc`. Not with `readOnly` nor `insertOnly`.
   */
  reorder?: { field: K; within?: K }
  /**
   * `true`: a row is a link to the detail page (`/admin/<name>/<id>`) instead of
   * opening the view dialog, which stays in the row's "..." menu; the "Open
   * record" arrow goes away. Needs `detail` and `@telamonjs/ui` >= 1.62.0. Default `false`.
   */
  rowHref?: boolean
}

/** Color of the module's icon in the dialog headers: the `ColorPreset` of `@telamonjs/ui`. */
export type ModuleColor =
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'violet'
  | 'green'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'orange'
  | 'amber'
  | 'red'
  | 'rose'
  | 'pink'
  | 'gray'
  | 'slate'

/** The view dialog (a row click opens it). */
export interface ModuleView<K extends string = string> {
  /**
   * Up to 4 fields shown as stat cards in the view dialog's header (not in the
   * edit form). Any field but `json`, `datetime` and a multiple `enum`.
   */
  stats?: K[]
}

/** A titled group of the create/edit form. `label` and `description` are source-language text, like the labels. */
export interface ModuleFormSection<K extends string = string> {
  label: string
  description?: string
  /** A Lucide icon name, e.g. `'MapPin'`, next to the label (the heading, or the tab). */
  icon?: string
  /**
   * Side by side in a wide dialog: 1 at the left, 2 at the right (list the left ones first), one
   * column on a phone. A section without it takes the full width. Not with `tabs`.
   */
  column?: 1 | 2
  /** The section's fields, in the order the form shows them. */
  fields: K[]
}

/** The create/edit form's layout. */
export interface ModuleForm<K extends string = string> {
  /**
   * Titled sections: every form field (one not hidden from the form) goes in
   * exactly one, a field missing from all of them is refused. Default: one
   * "Details" section with every form field, in definition order.
   */
  sections?: Array<ModuleFormSection<K>>
  /** A tab per section in the create and edit dialogs (two or more sections). Default: tabs only past 20 fields. */
  tabs?: boolean
}

export interface ModuleTab {
  id: string
  label: string
  order: number
}

export interface ModuleParent<K extends string = string> {
  /** A `ref` field, also listed in `list.filters`. */
  field: K
  /** The tab added to the parent's detail page. */
  tab?: { label: string; order: number }
  /** `false` drops the child's own menu entry and list route. Default `true`. */
  standalone?: boolean
}

export interface ModuleDefinition<F extends ModuleFields = ModuleFields, S extends string = string> {
  /** kebab-case: route, folder, permission prefix, i18n namespace. */
  name: string
  /** PascalCase Prisma model. */
  model: string
  /**
   * The singular and plural labels (source language). `new` is the title of the
   * create dialog and the text of the create button, e.g. `'New order'` (gender
   * varies by language, so it is written out; needs `@telamonjs/ui` >= 1.75.0);
   * default: `one` and the library's "New". `counter` is the noun after the row count, as
   * written, for a title that is not the plural of the rows ("Catalog": `{ one:
   * 'item', other: 'items' }`); default: `one`/`other`, lowercase first letter.
   */
  label: { one: string; other: string; new?: string; counter?: { one: string; other: string } }
  /**
   * Text under the title in the header of the list page (source language, like
   * labels). The header also carries the title, the menu icon and, with create
   * permission, the create button (`label.new`). Default: no description.
   */
  description?: string
  /**
   * The field that names a row (dialog title, parent selects, tab header). A
   * required `ref` names it with the parent's display (a join module).
   */
  display?: Extract<keyof F, string>
  fields: F
  /**
   * Columns only the server writes (a hash, a counter): omitted from every
   * query of the service base, absent from the DTOs, the form and the wire
   * type; the owned service sets them in `beforeCreate` / `beforeUpdate`.
   */
  server?: { fields?: Array<ModelField & { name: S }> }
  unique?: Array<ModuleUnique<Extract<keyof F, string> | NoInfer<S>>>
  /** Non-unique indexes (`@@index`): field names (a `ref` is its `<field>Id`), server columns or timestamps. */
  index?: Array<Array<Extract<keyof F, string> | NoInfer<S> | 'createdAt' | 'updatedAt'>>
  list?: ModuleList<Extract<keyof F, string>>
  /**
   * A detail hub at `/admin/<name>/<id>`: one tab per entry (at least one).
   * The tab with id `data` shows the record's fields; any other id gets an
   * owned `_components/<Id>Tab.tsx` to fill. Sub-resources add their own tab.
   * `layout`: `'tabs'` (default) draws them as horizontal tabs; `'rail'` as a
   * vertical rail with icons (`AdminPortal`), plus an "All sections" launcher.
   * `defaultTab` (rail only): the section a URL without `?tab` opens, e.g.
   * `'data'`, a declared tab or a sub-resource's; the launcher moves to
   * `?tab=all`. Default: the launcher.
   */
  detail?: { tabs: ModuleTab[]; layout?: 'tabs' | 'rail'; defaultTab?: string }
  /** One parent, or several (a join module listed in a tab of each). */
  parent?: ModuleParent<Extract<keyof F, string>> | Array<ModuleParent<Extract<keyof F, string>>>
  /**
   * Default `<name>.read` / `<name>.write`; a code set here replaces it in every generated place, the catalog included.
   * `extra`: codes the module's hand-written code uses (a custom endpoint, a read-only module's own writes). Each
   * gets a catalog line in `rbac.ts` and is never dropped as a stale default.
   */
  permissions?: { read?: string; write?: string; extra?: Array<{ code: string; description: string }> }
  /**
   * `icon` is a name from the app's icon registry; also the icon of the dialog headers.
   * `entry: false` writes no menu entry (every module: `menu: false` in `defineConfig`).
   */
  menu?: { icon?: string; group?: string; order?: number; entry?: boolean }
  /** The icon color of the dialog headers. Default: the first parent's, else `'blue'`. */
  color?: ModuleColor
  /** The view dialog a row click opens: the record's fields read-only, edit from its footer. */
  view?: ModuleView<Extract<keyof F, string>>
  /** The create/edit form: titled sections and tabs (see `ModuleForm`). Not with `readOnly`. */
  form?: ModuleForm<Extract<keyof F, string>>
  /**
   * Rows are created and read, never updated or deleted: no update or delete in
   * the service base, controller (PATCH and DELETE answer 404: no route), REST
   * client and list. Default `false`.
   */
  insertOnly?: boolean
  /**
   * For rows only the server writes (an audit-like child): the API exposes
   * `GET` list and `GET /:id` and nothing else. No create, update or delete in
   * the service base, controller (POST, PATCH and DELETE answer 404: no route)
   * or REST client, no DTOs, no `write` permission in the catalog, and the
   * list has no "New" button, row mutations or dialogs. The server writes the
   * rows itself (Prisma). Works as a detail tab and as a child of a `parent`.
   * Cannot be combined with `insertOnly`. Default `false`.
   */
  readOnly?: boolean
  /**
   * Example values for the generated spec, as JS expression source. `body`, an
   * object expression, is merged over the generated create body wherever this
   * module's body is built (its own spec and every spec that creates it as a
   * parent or child); `change` replaces the PATCH body of its CRUD case. In
   * scope for `body`: `api`, `b` (the generated body), `uniq()`, `parent(module)`;
   * for `change`: `api`, `body` (the created body), `row` (the created row),
   * `uniq()`. Both run inside an async function: `await` works. `together`: groups
   * of fields that only go together (a product and the operator it belongs to);
   * the 409 case of a unique copies the whole group from the first row.
   * `remove`: how a row of this module goes after the suite, in every spec that
   * creates one (its own, its parents' and its children's), for a row a plain
   * delete through Prisma cannot take (a history points at it). An expression
   * too, awaited; in scope: `api`, `id` and `tokens` (`tokens.writer` holds the
   * codes of every module the spec creates). With it the module's own spec does
   * not call DELETE as the writer: those cases are an `it.todo` for the owned
   * spec, since the rule of the service decides what they answer.
   */
  spec?: { body?: string; change?: string; together?: Array<Array<Extract<keyof F, string>>>; remove?: string }
  /**
   * Generated files the app takes over (created once, never rewritten, ignored
   * by `--check`), e.g. `'page.tsx'` or `'<name>.int.spec.ts'`.
   */
  own?: string[]
  meta?: ModuleMeta
}

// ---------------------------------------------------------------------------
// The normalized module: what templates and preset hooks read
// ---------------------------------------------------------------------------

/** A `ref` resolved to its parent. */
export interface ResolvedRef {
  module: string
  model: string
  /** The parent's REST client export, e.g. `territoriesApi`. */
  client: string
  /** The parent's field shown in selects and list cells. */
  display: string
  /** Set when the parent's `display` is a ref: the field of that ref's parent shown through it. */
  displayField?: string
  /** Set when the field shown is an enum of a definition: the prefix of its labels, e.g. `shifts.options.period`. */
  displayOptions?: string
  /** Set when the field shown is a date, a datetime, money or a decimal of a definition: how to write it in the app's language. */
  displayFormat?: { type: 'date' | 'datetime' } | { type: 'money'; currency?: string } | { type: 'decimal'; scale: number }
  /** `true` when the parent has a definition (its model is generated too). */
  generated: boolean
  /** Prisma relation name, set when the module has more than one ref to the same model, or refers to itself. */
  relationName?: string
  /** The parent definition's `meta`, when `generated` (to tell a tenant parent from a global one, say). */
  meta?: ModuleMeta
}

type Normalized<F> = F & {
  name: string
  /** The Prisma/wire column: the field name, or `<field>Id` for a ref. */
  column: string
  optional: boolean
  hidden: Array<'list' | 'form'>
  /** Set on a field of a preset's field kind, and on an open enum: its extra DTO validator. */
  validator?: FieldKindValidator
}

export type NormalizedField =
  | Normalized<Exclude<ModuleField, RefField | DecimalField | KindField>>
  | Normalized<DecimalField & { precision: number; scale: number }>
  | Normalized<Omit<RefField, 'model' | 'client' | 'display'> & { ref: ResolvedRef }>

export type NormalizedRefField = Extract<NormalizedField, { type: 'ref' }>

/** A child module's ref pointing at this module: the parent side of the relation. */
export interface InverseRelation {
  /** Field name on the parent model, e.g. `communities` (or `communitiesOrigin` for a second ref). */
  name: string
  module: string
  model: string
  /** The child's ref field. */
  field: string
  relationName?: string
  /** Set when the child is a sub-resource listed in a tab of this module. */
  tab?: { label: string; order: number }
}

/** A definition with every default applied, refs resolved and inverse relations computed. */
export interface NormalizedModule {
  /** The definition file, relative to the app root. */
  file: string
  name: string
  model: string
  label: { one: string; other: string; new?: string; counter?: { one: string; other: string } }
  /** Text under the title of the list page. */
  description?: string
  display: string
  /** In definition order. */
  fields: NormalizedField[]
  /** Columns only the server writes (`server.fields`). */
  server: { fields: ModelField[] }
  /** `columns`: the definition's fields as columns, then passed through the presets' `model.unique`; `where` keyed by column. */
  unique: Array<{ fields: string[]; columns: string[]; message: string; where?: Record<string, string | number | boolean | null> }>
  /** Non-unique indexes, as columns. */
  index: string[][]
  list: {
    columns: string[]
    search: string[]
    sort: { by: string; order: 'asc' | 'desc' }
    /** The `ref`, `enum` and `boolean` ones; the date ranges are in `dateFilters`. */
    filters: string[]
    /** `list.toolbarFilters`, when set: the names of `filters` drawn as selects in the toolbar. */
    toolbarFilters?: string[]
    /** The date ranges of `list.filters`, when there is any: `<param>From` and `<param>To` over `column`. */
    dateFilters?: Array<{ param: string; column: string; type: 'date' | 'datetime' }>
    /** `list.extraFilters`, when there is any; `options` is unset for a boolean, whose `values` are `'true'` and `'false'`. */
    extraFilters?: Array<{ name: string; label: string; values: string[]; options?: Record<string, string> }>
    /** The status buttons, normalized: every group as `{ id, label, values }`, `more` and `tones` defaulted. */
    status?: {
      field: string
      /** The enum (or boolean) column. */
      column: string
      /** The values, in button order: the enum's, or `'true'` and `'false'` as `labels` orders them. */
      values: string[]
      /** A boolean's value labels (`list.status.labels`); undefined for an enum, whose labels are its values'. */
      labels?: { true: string; false: string }
      groups: Array<{ id: string; label: string; values: string[] }>
      default?: string
      more: string[]
      tones: Record<string, ModuleStatusTone>
      allLabel?: string
    }
    /** The empty state: `list.empty`'s texts (when set) and its icon, else the module's `icon`. */
    empty: { title?: string; description?: string; icon: string }
    /** `list.reorder` with its columns; its `field` is normalized hidden from the list and the form. */
    reorder?: { field: string; column: string; within?: { field: string; column: string } }
    /** `list.footer`: the note of the status bar. */
    footer?: string
    /** Set when a row links to the detail page. */
    rowHref?: true
  }
  /** `layout` defaulted to `'tabs'`. */
  detail?: { tabs: ModuleTab[]; layout: 'tabs' | 'rail'; defaultTab?: string }
  /** The first of `parents`. */
  parent?: NormalizedModule['parents'][number]
  /** Every parent, in definition order (`[]` without one). */
  parents: Array<{ field: string; module: string; tab?: { label: string; order: number }; standalone: boolean }>
  /** `extra`: `[]` without `permissions.extra`. */
  permissions: { read: string; write: string; extra: Array<{ code: string; description: string }> }
  menu: { icon?: string; group?: string; order?: number; entry?: boolean }
  /** The dialog headers' icon: `menu.icon`, else the first parent's, else `'FileText'`. */
  icon: string
  /** The dialog headers' icon color: `color`, else the first parent's, else `'blue'`. */
  color: ModuleColor
  /** `stats`: `[]` without any. */
  view: { stats: string[] }
  /** `sections`: `[]` without `form.sections` (one "Details" section). */
  form: { sections: ModuleFormSection[]; tabs?: boolean }
  insertOnly: boolean
  readOnly: boolean
  spec?: { body?: string; change?: string; together?: string[][]; remove?: string }
  own: string[]
  meta: ModuleMeta
  /** Sorted by name. */
  inverse: InverseRelation[]
}

// ---------------------------------------------------------------------------
// Presets (design §4.2)
// ---------------------------------------------------------------------------

/**
 * The named places of the built-in templates where a preset injects text
 * (`fragments`). The list is fixed: a need without a slot is a new slot in a
 * minor release, or a replaced template (`templates`).
 *
 * | Slot | Where the text goes |
 * | --- | --- |
 * | `service.imports` | import lines of `generated/<name>.service.base.ts` |
 * | `service.createData` | properties added to the data of `create()`, e.g. `tenantId: requireTenant(),` |
 * | `service.listWhere` | statements in `list()` after the filters, with `where` in scope |
 * | `service.where` | properties of the `scope()` hook: added to the `where` of every query (list, read, update, delete), e.g. `tenantId: requireTenant(),` |
 * | `service.hooks` | members appended to the service base class |
 * | `controller.imports` | import lines of the controller |
 * | `controller.decorators` | decorators of the controller class, above `@Controller` |
 * | `dto.imports` | import lines of the DTO file |
 * | `dto.createFields` | properties appended to the create DTO |
 * | `client.imports` | import lines of the web REST client |
 * | `client.fields` | properties of the client's entity, which then extends the wire type of the domain file |
 * | `config.imports` | import lines of `config.tsx` |
 * | `config.base` | properties appended to `baseConfig` in `config.tsx` |
 * | `page.imports` | import lines of `page.tsx` |
 * | `page.props` | JSX attributes of `<ListPage>` in `page.tsx` |
 * | `spec.imports` | import lines of `generated/<name>.int.spec.ts` |
 * | `spec.setup` | statements in the spec's top `describe`, after its `beforeAll`: own hooks, fixtures, replaced `tokens` or `bodies` entries |
 * | `spec.cases` | tests appended to the spec's top `describe` |
 *
 * In `spec.setup` and `spec.cases`, the generated spec has in scope: `api`
 * (`startApi()` of `apps/api/test/int-harness.ts`: `request`, `token`,
 * `prisma`), `MODULE` (the module name, also its route), `PERMISSIONS`
 * (`read`, `write`, `all`), `tokens` (`writer`, `reader`, `nobody`, reassignable
 * in a `beforeAll`), `bodies` (a valid create body per module, replaceable),
 * `create(module, body, token?)` (POST, 201 expected, deleted after the suite),
 * `parent(module)` (creates a row, returns its id) and `removers` (how a row of
 * each module is deleted after the suite, its `spec.remove` or a delete through
 * Prisma; add an entry to create rows of a module the spec does not know, or
 * replace one that must stay: an entry set here wins over `spec.remove`).
 */
export const MODULE_SLOTS = [
  'service.imports',
  'service.createData',
  'service.listWhere',
  'service.where',
  'service.hooks',
  'controller.imports',
  'controller.decorators',
  'dto.imports',
  'dto.createFields',
  'client.imports',
  'client.fields',
  'config.imports',
  'config.base',
  'page.imports',
  'page.props',
  'spec.imports',
  'spec.setup',
  'spec.cases',
] as const

export type ModuleSlot = (typeof MODULE_SLOTS)[number]

/**
 * The built-in templates a preset can replace (`templates`), by id. The detail
 * hub's are `web.detail` (`[id]/page.tsx`), `web.tabs` (the `[id]/tabs.ts`
 * registry, created once), `web.tab.data` (`_components/DataTab.tsx`) and
 * `web.tab.child` (a sub-resource's `_components/<Name>Tab.tsx`).
 */
export const MODULE_TEMPLATES = [
  'prisma.model',
  'api.dto',
  'api.controller',
  'api.service.base',
  'api.index',
  'api.service',
  'api.module',
  'api.spec',
  'domain',
  'web.client',
  'web.config',
  'web.config.custom',
  'web.page',
  'web.menu',
  'web.detail',
  'web.tabs',
  'web.tab.data',
  'web.tab.child',
] as const

export type ModuleTemplateId = (typeof MODULE_TEMPLATES)[number]

/** Text for a slot: fixed, or per module (`undefined` adds nothing). Several lines are indented as the slot. */
export type ModuleFragment = string | ((mod: NormalizedModule) => string | undefined)

/** A preset's field kind: a DTO validator on top of the base type. */
export interface FieldKindValidator {
  /** The import line, e.g. `import { IsDocument } from '../../../common/validators'`. */
  import: string
  /** e.g. `@IsDocument()`. */
  decorator: string
}

/** A named field type built on a base type; a definition uses its name as `type`. */
export interface FieldKind {
  base: 'text' | 'int' | 'decimal' | 'money' | 'date' | 'datetime' | 'boolean' | 'json'
  /** Defaults for the base type's keys (`pattern`, `maxLength`, `transform`…); the definition's own keys win. */
  pattern?: string
  maxLength?: number
  transform?: 'upper' | 'lower'
  precision?: number
  scale?: number
  min?: number
  max?: number
  currency?: string
  validator?: FieldKindValidator
}

/** Names of the app's field kinds, for `type` in definitions. Augment it in the app, like `ModuleMeta`. */
export interface ModuleFieldKinds {}

/** A field of a preset's kind (see `ModuleFieldKinds`). */
export interface KindField extends FieldBase {
  type: Extract<keyof ModuleFieldKinds, string>
}

/** One extra Prisma field row: `name type attributes`. */
export interface ModelField {
  name: string
  /** e.g. `String`, `Tenant`. */
  type: string
  attributes?: string
}

/** The other side of a relation a preset adds to a hand-written model (`model.inverse`). */
export interface ModelInverse {
  /** The hand-written model, e.g. `Tenant`. */
  model: string
  /** Default: the module name in camelCase, e.g. `communityVisits`. */
  name?: string
  /** The relation's name, when the generated model has more than one relation to `model`. */
  relationName?: string
}

/** An extra file per module. */
export interface PresetFile {
  /** Relative to the app root. */
  path: string
  content: string
  /** `generator` (default): rewritten on every run, under the generated header. `scaffold`: created once. */
  owner?: 'generator' | 'scaffold'
}

/**
 * One line inserted at its sorted position in an app file (design §3.4).
 * Built-in ids: `permissions` (the two catalog lines in `rbac.ts`),
 * `app-module.import` and `app-module.entry` (`AppModule`).
 */
export interface SharedLine {
  id: string
  /** Relative to the app root (or absolute). */
  path: string
  /** Opens the block (exclusive); omitted: the file's start. */
  start?: RegExp
  /** Closes the block (exclusive); omitted: the file's end. */
  end?: RegExp
  /** An item of the block; its first group is the sort key. */
  item: RegExp
  line: string
  /** The warning when the file or anchor is missing. */
  manual?: string
}

/** What `afterGenerate` gets: the paths written and a command runner. */
export interface AfterGenerateContext {
  /** The app root, the cwd of `run`. */
  root: string
  /** The modules of this run. */
  modules: string[]
  created: string[]
  modified: string[]
  /** Runs a shell command in `root`, output inherited; throws when it fails. */
  run(command: string): void
}

/**
 * A preset adapts the generator to an app (design §4.2). Several presets
 * compose in config order: lists (model fields, attributes, doc comments,
 * fragments, files) concatenate; for replacements (`model.relation`, field
 * kinds) the last preset that answers wins; `templates`, `sharedLines` and
 * `model.unique` chain, each preset getting the previous result.
 */
export interface ModulePreset {
  name: string
  /** Extra reserved field names (a tenant column, for instance). */
  reserved?: string[]
  model?: {
    /** Extra fields on every generated model, after `id`. */
    fields?(mod: NormalizedModule): ModelField[]
    /** Extra block attributes (`@@unique`, `@@index`), before `@@map`. */
    attributes?(mod: NormalizedModule): string[]
    /** `///` lines above the model, without the slashes. */
    docComments?(mod: NormalizedModule): string[]
    /** The `@relation(...)` of a ref (e.g. a composite key); `undefined` keeps the default. */
    relation?(field: NormalizedRefField, mod: NormalizedModule): string | undefined
    /**
     * The columns of each `unique` of a definition, e.g. `(columns) => ['tenantId', ...columns]`.
     * Feeds the `@@unique` of the model and the 409 mapping of the service.
     */
    unique?(columns: string[], mod: NormalizedModule): string[]
    /**
     * The other side of each relation `fields` adds to a hand-written model:
     * the generator inserts `<name> <Model>[]` into that model, as it does for
     * a ref to a hand-written parent.
     */
    inverse?(mod: NormalizedModule): ModelInverse[]
  }
  /** Named field types; a definition uses the name as `type`. */
  fieldKinds?: Record<string, FieldKind>
  /** Text injected at the slots of the built-in templates (`MODULE_SLOTS`). */
  fragments?: Partial<Record<ModuleSlot, ModuleFragment>>
  /**
   * Properties added to the `where` of the lookup of a ref's parent, e.g.
   * `tenantId: requireTenant(),`: the list filter (404) and the parents a
   * create or update points at (400) are then confined. `undefined` adds nothing.
   */
  parentWhere?(field: NormalizedRefField, mod: NormalizedModule): string | undefined
  /**
   * Properties added to the `where` with which the generated spec picks an
   * existing row of a hand-written parent, written in spec scope, e.g.
   * `tenantId: api.tenantId,`: with a `parentWhere`, a row the API would refuse
   * is never picked. `undefined` adds nothing.
   */
  specParentWhere?(field: NormalizedRefField, mod: NormalizedModule): string | undefined
  /** Extra files per module. */
  files?(mod: NormalizedModule): PresetFile[]
  /** The module's shared-file lines: return `lines` changed (drop a built-in id to replace it). */
  sharedLines?(mod: NormalizedModule, lines: SharedLine[]): SharedLine[]
  /** Replaces a built-in template; `render()` is the built-in output (or the previous preset's). */
  templates?: Partial<Record<ModuleTemplateId, (mod: NormalizedModule, render: () => string) => string>>
  /** Checks a definition's `meta`: return an error message to refuse it. */
  meta?(meta: ModuleMeta, definition: ModuleDefinition): string | undefined
  /** Runs after a run that wrote files (never with `--check`, `--dry-run`, or when nothing changed). */
  afterGenerate?(ctx: AfterGenerateContext): void | Promise<void>
}

/** `telamonjs.config.ts`. Every key is optional; no file means the defaults. */
export interface ModuleConfig {
  /** Default `telamonjs/modules`. */
  modulesDir?: string
  /** `source` defaults to `pt-BR`: the locale the definitions' labels are written in. */
  i18n?: { source?: string }
  /**
   * `false`: no module writes a menu entry, for an app whose menu is not
   * `src/config/menu.ts`. The modules' `menu.icon` still heads their pages. Default `true`.
   */
  menu?: boolean
  presets?: ModulePreset[]
}

/**
 * Field names are checked against `fields` (in `display`, `unique`, `index`,
 * `list`, `parent`), and against the `server` columns where they are allowed. Returns the plain `ModuleDefinition`: `keyof F` makes
 * `ModuleDefinition<F>` invariant, so the narrow type would not fit lists of
 * definitions.
 */
export function defineModule<F extends ModuleFields, S extends string = never>(definition: ModuleDefinition<F, S>): ModuleDefinition {
  return definition as unknown as ModuleDefinition
}

export function defineConfig(config: ModuleConfig): ModuleConfig {
  return config
}

export function definePreset(preset: ModulePreset): ModulePreset {
  return preset
}
