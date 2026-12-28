---
name: telamonjs-ui
description: >-
  How to build admin screens in an app that consumes @telamonjs/ui (a single-package app or the apps/web of a
  TelamonJS monorepo) right the first time: the evidence rule against the installed .d.ts, ListPage filters
  (status buttons with dots and counts, the Filters panel, filter state in the URL), infinite scroll and
  PaginatedResponse, one status tone map per module (column, buttons, dialog header), the create button and
  empty state, date-only values that must not shift with the time zone,
  i18n slots, dialogs (rich headers, the row click that opens the view), the detail hub and permissions. Use it for any change to a list, column, filter, badge,
  date, dialog, detail page, menu entry or action in src/app/admin, even when the user only says "add a filter",
  "show the status", "the date is off by one day" or "hide this button for some users". When the framework
  seems to lack something, read the last section before working around it.
---

# Building admin screens with @telamonjs/ui

This app's `AGENTS.md` is the contract: shell, `CrudConfig`, exact-name traps, what does not exist, the
`telamonjs lint` rules, i18n and RBAC. Read it before the first edit of a session. In a monorepo the web
code (and this skill) lives in `apps/web`: run every path and command below from there. For a whole new
CRUD module, follow the `telamonjs-crud` skill first; this one covers what goes inside the screens.

## 1. Evidence first

Names that look right and do not exist compile as no-ops or fail at runtime. Before you use a component,
prop, hook or type, confirm it in the version this app has installed:

```bash
cat node_modules/@telamonjs/ui/package.json | grep '"version"'
grep -rn "civilDate" node_modules/@telamonjs/ui/dist --include='*.d.ts'
grep -rn "interface ToolbarFilterOption" -A20 node_modules/@telamonjs/ui/dist --include='*.d.ts'
```

- The installed `.d.ts` wins. The framework's `docs/exports.md`
  (https://github.com/telamonjs/telamonjs/blob/main/docs/exports.md) lists every entry point and name, but
  it describes `main`, which may be ahead of your installed version.
- Guides with full examples: https://telamonjs.com/docs (patterns: ListPage, dialogs, i18n).
- The working reference in this app: `src/app/admin/usuarios/` (config, detail, API client).
- Import from the entry point the `.d.ts` names: `msg`, `Msg`, `useText` and `useFormat` come from
  `@telamonjs/ui/i18n`; `@tanstack/react-query` and `next-intl` are imported directly, never through
  `@telamonjs/ui`.

If a name is in none of these, it does not exist. Do not borrow it from another admin framework or an
older project; ask, or see section 9.

## 2. The traps, in one line each

`AGENTS.md` ("Exact-name traps", "What does NOT exist") has the detail. Check your diff against these:

- No `'select'` field type: `'relationship'`. Its options (and those of `multiselect` and `radio`) come from `loadField`.
  `'radio'` is for two to five short options that should all be in sight.
- Field props are `label` and `description`; full width is `span`, not `className: 'w-full'` (CSS Grid).
- `config.tsx` starts with `'use client'`.
- `queryFn` resolves `PaginatedResponse<T>`; `mutationFn` resolves `{ success, data? }`.
- Nested CRUD gets the data first: `create(data, { id: parentId })`, `update(data, { id, itemId })`.
- The shell is `AdminShell`; menu icons are strings resolved by the app's icon registry.
- Text slots are `I18nText`: a `msg()` read without `useText()` renders as `[object Object]`.
- Do not select from a Zustand store with a dynamic selector inside a custom hook (infinite loop).
- Notifications are `notify` from `@telamonjs/ui` (sonner: `notify.success(…)`, `notify.error(…)`); the root `toast` is the shadcn one and never shows under the mounted `Sonner`.

## 3. Lists: data, paging and filters

**Infinite scroll is the default and the only mode `telamonjs lint` accepts here** (`list.infiniteScroll:
false` is an error). It stops fetching from `page`/`totalPages`, so `query.queryFn` must resolve a
`PaginatedResponse<T>`: `{ data, total, page, pageSize, totalPages }`. It receives `ListQueryParams`
(`page`, `pageSize`, `search`, one `sortBy` string, `sortOrder`, `filters`); a client typed that way is
passed as is: `queryFn: ordersApi.list`. An endpoint that answers a plain array (a small list) is wrapped:
`queryFn: arrayQueryFn(ordersApi.all, { searchFields: ['number', 'customer.name'] })`, which searches,
filters, sorts and pages in memory.

**Status as toolbar buttons.** A status (or any short enum) is a `list.toolbar.filters` entry
(`ToolbarFilterConfig`). Its `key` reaches `queryFn` as `params.filters[key]`. Each option takes a `dot`
(a Tailwind background class) and `more: true` moves a rare option into the Filters panel. With
`allValue` set, the "all" option is an ordinary button and its value is dropped from the query;
`showAll: true` draws it as the LAST button (the list should open on the slice that needs action, set with
`defaultValue`, and "All" comes last); `showAll: 'start'` draws it first.

```tsx
toolbar: {
  counterLabel: msg('orders.counter'),
  filters: [
    {
      key: 'status',
      label: msg('orders.fields.status'),
      displayMode: 'buttons',
      allValue: 'all',
      showAll: true,
      defaultValue: 'open',
      options: [...orderStatusOptions, { value: 'all', label: msg('orders.status.all') }],
    },
  ],
},
```

**Counts on the buttons.** Each option takes `count` (a number from the server, left out while it loads).
Fetch the counts with `useQuery` in the page (an endpoint that groups by status under the list's other
filters) and build the config in a `useMemo` keyed on them, exactly like the Filters panel example below.
Never fake a count from the rows loaded so far: infinite scroll only has the first pages. In a TelamonJS
monorepo, `list.status` in the module definition generates all of this (the counts endpoint, the buttons,
the "All" button and the URL state); see the `telamonjs-module` skill. Older ui versions have no `count` or
`showAll`: check the installed `.d.ts`, and there put the count in the label with an ICU message.

**Options from the server** (client, unit): `displayMode: 'select'` and `loadOptions: () => clientsApi.options()`
on the filter, with the "all" choice in `options` (`[]`: a plain "All"). No `useQuery` in the page: the list loads and caches them,
and has the search field. Not for a table with thousands of rows, it is not a server search.

**Filter state lives in the URL, never in a `useState`.** A reload, Back or a shared link must reopen the
same list. Two mechanisms, and they must not share a param:

1. Toolbar filters: list the key in `urlFilters` and turn on `urlSync`. The button is seeded from the URL
   and writes it back; "all" removes the param.

   ```tsx
   <ListPage config={config} urlSync urlFilters={{ status: 'string' }} />
   ```

2. Everything else (customer, period, document number) goes in the Filters panel built by
   `useUrlFilters`. It returns the three `ListPage` props plus `values` for the query. Declare the
   definitions at module level, and do not also list their params in `urlFilters`.

   ```tsx
   'use client'

   import { useMemo } from 'react'
   import { ListPage, useUrlFilters, type ListQueryParams, type UrlFilterDef } from '@telamonjs/ui'
   import { ordersConfig } from './config'

   const FILTERS: UrlFilterDef[] = [
     { kind: 'dateRange', param: 'due', label: 'Due date', defaultValue: 'last30Days' },
     { kind: 'text', param: 'doc', apiKey: 'document', label: 'Document' },
   ]

   export function OrdersList() {
     const { values, filtersPanel, activeFilters, onClearFilters } = useUrlFilters(FILTERS, { shallow: true })
     const config = useMemo(
       () => ({
         ...ordersConfig,
         query: {
           ...ordersConfig.query,
           queryKey: [...ordersConfig.query.queryKey, values],
           queryFn: (params: ListQueryParams) =>
             ordersConfig.query.queryFn({ ...params, filters: { ...params.filters, ...values } }),
         },
       }),
       [values]
     )
     return (
       <ListPage
         config={config}
         urlSync
         urlFilters={{ status: 'string' }}
         filtersPanel={filtersPanel}
         activeFilters={activeFilters}
         onClearFilters={onClearFilters}
       />
     )
   }
   ```

   In a real app the labels are `msg()` keys, like every other text slot.

   `defaultValue` of a `dateRange` is a period by name, for a table too large to list whole: it applies from
   the first query, and clearing goes back to it. Leave it out when "all time" is a fair answer.
   `defaultOnlyUnfiltered: true` keeps it from hiding what a link is about: with `view`, a search or any
   other filter in the URL, the list opens on all time.

   To show the period in the toolbar, `<DateRangePicker {...dateRangeProps('due')} showPresetName />` in
   `toolbarContent`. A period outside a list (a report, a form) is the same `DateRangePicker`, or
   `DateRangeCalendar` inside a panel: use the second argument of `onChange`, the days as `YYYY-MM-DD`,
   and never `toISOString()` on its `Date`s.

   `shallow: true` writes the filters without asking the server for the page again. Leave it out
   when a Server Component of the page reads them from `searchParams`. The params of `urlSync` and
   `dialogs.*.urlParam` are always written that way: read them in a Client Component, or the server
   sees a change only on the next load.

**Content above the list** (a totals bar, a status panel) goes in the `header` prop, not in a
sibling element: a sibling breaks the list's height and pushes the footer off screen. An alert about the
rows goes in `list.notice` (section 7). Totals of the current filter can also go in `footerContent`; as a
function, `({ selectedRows }) => ...`, it can sum the selection.

**Rows under a heading** (by week, by client): `list.groupBy: { key: o => o.week, label: week => msg(...) }`. The
server must sort by the same thing (`defaultSortBy`); the list does not gather rows. Infinite list only, and no
count from `label`'s `rows`: they are just the loaded ones.

**Rows that open in place** (`list.expand`; `expand` in `InfiniteList` and `DataTable`): an arrow opens the
row, the row click keeps opening the view. Use it for short content that helps decide or fix something
right there (the items of an order, what blocks an invoice); a long record or a big form stays in the
dialog, and what fits in a column stays in a column. `render` returns a component, mounted only while the
row is open: put the `useQuery` in it. Never build this with a custom cell or a `useState` of open ids.

```tsx
// a block across the table
expand: { canExpand: (o) => o.itemCount > 0, render: (o) => <OrderItems orderId={o.id} /> },
// or lines under the table's own columns: OrderLots maps to <SubRow cells={{ number: lot.code, total: lot.total }} />
expand: { layout: 'rows', render: (o) => <OrderLots orderId={o.id} /> },
```

`SubRow` cells go by column id (`customer.name` is `customer_name`), and `<SubRow>Loading…</SubRow>` is one
line across. `mode: 'single'` keeps one row open. The arrow is named by the view title (a function) or the
row's `name`/`title`; rows with neither need `expand.rowLabel: (o) => o.number`. Recent: check `expand` in the installed `.d.ts` first.
Working example: `src/app/admin/papeis/`; guide: https://telamonjs.com/docs/components/expandable-rows.

**Column widths**: a long text pushes the table sideways. Give that one column `meta: { grow: true }` (it takes
the width left and ends in an ellipsis), and `size: 110` (px) to a column that must not move. Never set widths
with a class inside `cell`. A `cell` of blocks needs its own `truncate`.
Amounts and counts: `meta: { align: 'right' }` (header and cell), not a `text-right` inside `cell`. Recent: check the `.d.ts`.

**On phones** (below 768px): inside `AdminPortal`/`ContentPortal` pass `mobileFill`; the open section
scrolls by itself, so no scroll wrapper per panel. Cards instead of table rows are opt-in:
`list.mobile: 'cards'`, with `meta.mobile: 'title' | 'subtitle' | 'detail' | 'badge' | false` on the columns
(`'badge'`, ui >= 1.51: the status cell in the card's top row; or `cardComponent`); a list that keeps its table
takes `actionsConfig.display.mode: 'auto'`. Several `'subtitle'` columns share one line, the empty ones left
out. `display.maxInlineMobile: 1` keeps the first action other than view and delete a button on the phone, outside the "⋯" menu (`display.mobileFullWidth: true`: as wide as the card). Recent: check `mobile` in the installed `.d.ts` first.
Since ui 1.51 the rest is automatic below 768px, nothing to configure: two-row list toolbar (filters other
than the status buttons go to a Filters sheet, so `toolbarPrepend` selectors land there), one-line
`AdminHeader`, full-screen create/edit/view dialogs (no Cancel/Close buttons, the header X closes). Do not
rebuild any of that in the app; `forceDesktopMode` keeps a centered dialog. An `Input` has 16 px text on a
phone, or iOS zooms the page into it: never `text-sm`/`text-xs` in its `className`, but `md:text-xs`. Your own
footer buttons: `max-md:h-11` (44 px to touch), as the library's have.

**The rail layout** (`navigation={{ mode: 'rail', areas }}`), in the installed `.d.ts` of `AdminNavigation`: with many
areas `drawer: 'list'` (one list on a phone) and `drawerFooter` (the user menu there); `logoText` (a name beside
the logo); `collapsed` + `onCollapsedChange` for a page that wants the width. Never click the library's button by code.

**In a monorepo module**, `page.tsx` and `config.tsx` are generated: never edit a file whose header says
`@generated by telamonjs generate module`. An enum in the definition's `list.filters` already gets a
toolbar filter. To change how it renders (buttons, dots, `urlSync`), take the page over with
`own: ['page.tsx']` in `telamonjs/modules/<name>.ts`, rerun `pnpm telamonjs generate module` from the
workspace root, then edit the owned file. Config changes go in `config.custom.tsx` (`customize()`).

## 4. One status map per module

An enum is shown in at least three places: the column, the toolbar filter and the dialog header. Keep one
tone map per module, next to its `config.tsx`, and read it from all of them, so a status shows the same
color everywhere and a new color is a one-line change. A value without a tone is `neutral`.

```tsx
'use client'

import { STATUS_TONE_DOT, StatusBadge, type StatusTone } from '@telamonjs/ui'
import { msg } from '@telamonjs/ui/i18n'

export const orderTones: Record<string, StatusTone> = { open: 'warning', paid: 'success', canceled: 'danger' }
const label = (status: string) => msg(`orders.options.status.${status}`)

/** Toolbar filter options (section 3): the dot is the tone's color. */
export const orderStatusOptions = Object.keys(orderTones).map((value) => ({
  value,
  label: label(value),
  dot: STATUS_TONE_DOT[orderTones[value] ?? 'neutral'],
}))

/** Column cell: `cell: ({ row }) => <StatusBadge tone={...} label={...} />`, the same tone. */
export const orderStatusCell = (status: string) => <StatusBadge tone={orderTones[status] ?? 'neutral'} label={label(status)} />

/** `headerConfig.badge`: the header renders a StatusBadge of the same tone. */
export const orderStatusBadge = { field: 'status', tones: orderTones, getLabel: (o: { status: string }) => label(o.status) }
```

- An element of your own in a tone's colors (a chip, a map legend) takes `STATUS_TONE_BADGE[tone]`; a badge whose
  label is cut short takes `fullLabel` (tooltip and screen readers).
- `StatusTone`, `STATUS_TONE_DOT`, `STATUS_TONE_BADGE`, `StatusBadge`'s `tone` and the header badge's `tones` are recent: check
  them in the installed `.d.ts`. Without them, upgrade `@telamonjs/ui` instead of writing your own color
  classes or mapping tones onto the header's four `variants` (a success would turn primary blue there).
- The map is the one place where status colors are written: no `bg-green-500` literals in columns or
  filters.

## 5. Dates

Use `useFormat()` from `@telamonjs/ui/i18n` in client components; it follows the provider's locale and time
zone. Never `toLocaleDateString('pt-BR')` or a hardcoded date-fns locale in new code (the template's
`formatDate` in `src/lib/utils.ts` is a fixed-locale timestamp helper; do not reuse it for new columns).

| The value is | Example | Format with |
| --- | --- | --- |
| an instant (created, paid, sent at) | `2026-03-08T14:05:00Z` | `fmt.date(v)`, `fmt.dateTime(v)`, `fmt.relative(v)` |
| a calendar day (due, birth, start date) | Prisma `@db.Date`, `2026-03-08` | `fmt.civilDate(v)` |
| a month (reference, competence) | `2026-03`, field `type: 'month'`, or `MonthInput` out of a form | `fmt.month(v)` |

A calendar day is stored as midnight UTC. `fmt.date` converts it to the user's time zone, so anyone west of
UTC sees the previous day. `civilDate` formats it with no time zone applied (it takes a `Date`, a
`YYYY-MM-DD` string or a midnight-UTC ISO string, and returns `''` for null or invalid values). Keep the
value as it came from the API; do not `new Date()` it in the client first.

`civilDate` needs `@telamonjs/ui` 1.24.0 or later. If the installed `.d.ts` does not have it, upgrade; if you
cannot, add one local helper (not one per column) that formats with
`useFormatter().dateTime(d, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })` from
`next-intl`, marked `// TODO(telamonjs): civilDate`, and replace it after the upgrade.

**Events on a calendar**: `CalendarWithEvents` (`@telamonjs/ui/business`), by month or by week
(`views={['month', 'week']}`). Its dates are local days, not UTC ones: turn a `@db.Date` into
`new Date(y, m - 1, d)` first. `onEventDrop(event, date)` moves an event to another day; return the promise
of the save and a rejection puts the event back (toast the error yourself). For a list beside it, wrap both
in `CalendarDragProvider` and each entry in `CalendarDragItem`, and handle `onItemDrop(id, date)`. Load
events with `onRangeChange({ from, to })`: a week may belong to two months.

**Empty numbers in a form**: a `number`, `float` or `currency` field emits `null` when it is cleared, and a
`currency` field without a value is empty, not zero. An optional one needs a schema that accepts `null`
(`z.string().nullish()`); a required one refuses it: `z.number()` for `number`, `z.string().pipe(z.coerce.number())`
for `float` and `currency`, which emit text (`z.coerce.number()` alone turns `null` into a saved 0).

## 6. i18n

- In `config.tsx` (no hooks) every text slot is `msg('orders.key')` (`I18nText`). Inside JSX in a cell,
  render `<Msg k='orders.key' />`. A component that reads a slot of type `I18nText` resolves it with
  `const text = useText()` and `text(slot)`.
- Messages with numbers use ICU in the JSON
  (`"counter": "{count, plural, =0 {# orders} one {# order} other {# orders}}"`) and `msg(key, { count })`
  in code. Keep the `=0` branch in the plural form: some locales (pt-BR) read 0 as `one` ("0 order").
- A create title is its own message (`"new": "New order"`), never "New" + the label: gender and word
  order vary by language.
- Every new key goes into every locale file of the app (`messages/*.json`, or `messages/<locale>/` when the
  app uses one file per namespace). `AGENTS.md`, section "i18n", has the rules.

## 7. UX defaults: rich headers, the row click, create button and empty state

A list is not done with a plain title on a white dialog. Every module gets:

- **The create button of the library's lists**: `ListPage`'s toolbar renders it when `dialogs.create`
  exists; `list.createLabel: msg('orders.new')` names it. A button of your own (in `AdminHeader` `actions`) is `<TabToolbar.AddButton onClick={...} />`
  (plus icon, "New"), with `list.toolbar.showAdd: false` so there is only one. To go to a page or open your own dialog from the
  list's button, `list.onAdd: () => ...` (no `dialogs.create` needed, `permissions.create` still applies). Recent: check the `.d.ts`.
- **The page's title in the list's row**: a page that is only a list may drop the `AdminHeader`:
  `list.toolbar: { title: msg('orders.title'), icon: 'Package', titleAddon? }`, and `toolbarEnd` (a `ListPage` prop) for a
  control of your own at the end. Items of your own in the "⋯" menu (reports, import): `toolbarMenu`, also a `ListPage` prop, with
  `DropdownMenuItem`, `DropdownMenuLabel` and `DropdownMenuSeparator`; never a second "⋯" beside the list's. Never both a title there and an `AdminHeader`: that is two `h1`.
- **The same toolbar in every list**: `actionsMenu`, `addPosition: 'end'`, `showCounter`, `showRefresh`,
  `search: { width: 'sm' | 'lg' | 'fill' }`, `filtersMenu` (phone: one "Filters" button holds the status buttons too, with
  "Clear" and "Show N"), `showColumns` (a chooser of columns; `enableHiding: false` on the ones that must stay), `filterSeparators: false`, `filterIcon: false` and
  `collapse` go once in `<ListDefaultsProvider toolbar={{ ... }}>` around the shell, not in each config. Same place for
  the status bar (`statusBar={{ count, allLoaded, separator }}`, or `list.statusBar`) and the look of the tables: `frame={false}` (paginated tables without border and card background) and
  `uppercaseHeaders={false}` (headers of infinite and reorderable lists as written), `actionsHeader` ("Actions" shown over the actions column). `exportDelimiter=';'` there (or
  `list.exportDelimiter`) for a CSV that opens in columns where the decimal mark is the comma.
  A list with `list.reorder` looks like the infinite ones, status bar included; `list.frame: true` gives it the paginated table's look.
- **An empty state that names the module**: `list.emptyIcon` (the module's icon, a string) and, when the
  generic text says nothing useful, `list.emptyTitle` / `list.emptyDescription` as `msg()`. The create button and "Clear search and filters"
  are already there (`list.emptyAction` replaces the first); `list.errorTitle` names what failed to load.
- **A list that only reads** is a `ReadOnlyCrudConfig<T>`: no `form`, no `mutations`.
- **Something to say about the whole list** (overdue invoices, a pending import): `list.notice`, a component
  that returns `<ListNotice tone='warning' icon='AlertTriangle' action={...}>` or `null`. It sits between the
  toolbar and the rows; do not put a banner in ListPage's `header` for that.
- **One `headerConfig` for view, edit and create**: the module's icon (a registry string) and color, the
  record's name as title, a second field as subtitle, the status as a badge in the same tone as the
  list's column and buttons (`badge.tones`, section 4's map), and stat cards in the view. The edit form drops the stats by itself;
  create spreads it with a static title (`msg('orders.new')`; an item-less header ignores the badge).
  `iconStyle: 'plain'` and `stats.position: 'below'` (or `'chips'`: small badges under the subtitle) change the look, or `headerIconStyle`/`headerStatsPosition` of
  `DialogDefaultsProvider` for the whole app: no CSS for it.
- **A view body that repeats nothing**: the fields the header does not show, label above value, empty ones
  left out: `<DetailCard layout='vertical' hideEmpty fieldLayout='2-col' fields={...} />`.
- **A form in titled sections**: past a handful of fields, group `form.sections` by topic (identification,
  address, contact), each with a `label`, an `icon` (a Lucide name string) and, when it helps, a
  `description`. With two or more sections the labels render as headings (tabs with `useTabs`);
  `form.sectionTitles: 'always'` shows the one of a single section too.
  With tabs, `formTabsVariant='underline'` and `formTabsNavigation={false}` on `DialogDefaultsProvider` change the strip and
  leave only Cancel and Save in the footer (`tabsVariant`/`tabsNavigation` for one dialog): no CSS for it.
  A long form reads better in two columns than in tabs: `column: 1` on the sections of the left, then `column: 2` on
  those of the right (one column on a phone).
- **Help text that depends on the record**: `description: values => msg(...)` on the field (`undefined` for none), not a
  `component` field. `boxed: true` on a `boolean` field shows label, help and switch in one bordered row. Recent: check the `.d.ts`.
- **Placeholders that show the format**: set `placeholder` (a `msg()`) where the format is not obvious
  (`'00000-000'`, `'name@example.com'`); the default "Enter {label}" adds nothing.
- **Segment tabs inside a page** (mine / queue / all, a period switch): `TabsList variant="pill"`
  (`size="sm"` in dense areas) with `count` on each `TabsTrigger`, `highlight` on the one that needs
  attention. Sections of a record stay `ContentTabs`/`AdminTabs`; list status filters stay the toolbar's buttons.
- **A create that is a flow of its own** (find a person, then fill): `dialogs.create.renderContent: ({ close, created }) =>
  <Flow />` with `useDialogDirty` inside, not `list.onAdd` with a dialog of yours. `await created()` before you navigate.
- **A question before saving, for some values**: `dialogs.edit.confirmSave: (values, item) => ({ title, description }) | null`
  (`create`: the values alone), not a confirm inside the `mutationFn`.
- **A row click opens `dialogs.view`** (a quick look): `ListPage` wires it whenever `dialogs.view` exists.
  Edit and delete appear in the view's footer when the row allows them; do not add your own buttons. A custom
  row action goes there with `footer: 'start' | 'end'` ("Approve", "Print"), and `footerClose: 'desktop'` (or on
  `DialogDefaultsProvider`) keeps "Close" when there is nothing to edit. Recent: check the `.d.ts`.
  `dialogs.create.submitActions` adds submit buttons ("Publish" with `values`, "Save and open" with `onSuccess`,
  "Save and new" with `keepOpen`): no second form and no `renderHeader` button for it.
  A link to a filled form is `?create=1&type=visit` with `dialogs.create.urlDefaults: ['type']`: name only fields the
  person will look at, never an amount, an owner or a permission.
  `dialogs.view.navigation: true` adds previous/next (Alt+Up / Alt+Down) for people who check record after record.
  `maximizable: true` (view, edit, create, and a prop of `DialogFrame` and `SplitDialogFrame`) adds a button that makes the dialog fill the screen: wide tables, long forms.
  When the record has its own richer dialog, `list.onRowClick: (row, { setParams }) => setParams({ order: row.id })`
  replaces the view (one click, not view + "Open"); that handler owns its URL param.
- **Row actions: one inline at most, the rest in the "..." menu.** With a detail hub, its arrow
  (`actionsConfig.custom` with `href`, tooltip `msg('telamonjs.common.openRecord')`) is the inline one and
  `display: { maxInline: 1 }` sends view, edit and delete to the menu; the view's header offers "Open
  record" too (`headerConfig.actions` on `dialogs.view`). Without a hub, `display: { mode: 'dropdown' }`.
  Keep `standard.view` (in the menu): the focusable menu trigger is the keyboard way to the view. Never an
  eye or a trash button on every row.
  A custom action without `position` is a button; `position: 'dropdown'` puts it in the menu. There,
  `separatorBefore: true` starts a group and `tooltip: { content, showWhenDisabled: true }` says under the
  label why the item is off. Recent: check them in the installed `.d.ts` first.

```tsx
const header: DialogHeaderConfig<Order> = {
  icon: 'Receipt',
  iconColor: 'emerald',
  title: (o) => o.number,
  subtitle: (o) => o.customer.name,
  badge: orderStatusBadge, // { field: 'status', tones: orderTones, getLabel }
  stats: { items: [{ label: msg('orders.fields.total'), value: (o) => o.total, icon: 'DollarSign', color: 'emerald' }] },
}

dialogs: {
  view: { urlParam: 'view', title: (o) => o.number, headerConfig: header, renderContent: (o) => <OrderDetail order={o} /> },
  edit: { urlParam: 'edit', title: (o) => o.number, headerConfig: header },
  create: { urlParam: 'create', title: msg('orders.new'), headerConfig: { ...header, title: msg('orders.new') } },
},
```

A stat `value` is text, a number or a `msg()`: format it there, it is not a component (no hooks). In a
monorepo all of this is generated from the definition (`menu.icon`, `color`, `display`, `list.status`,
`view.stats`); see the `telamonjs-module` skill before writing it by hand.

- **The command palette (Ctrl/Cmd+K) also finds records**: `commandPalette={{ search: { load }, pinned }}` on
  `AdminShell`. `load(query, signal)` returns `CommandPaletteItem[]` from the server (`type: 'search'`, `group`,
  `href`, `description`), already filtered, ordered and checked for permission; reject on an error. Do not build a second palette
  for it. `navigation.onSearch` (rail layout) is for an app with a search of its own, a page or a dialog with filters: it
  replaces the palette, screens and actions included. `pinned` takes ids or hrefs of menu items; the app stores
  them per user. Recent: check `commandPalette` in the installed `.d.ts`.

## 8. Dialogs, the detail hub and permissions

- **Dialogs** (`AGENTS.md`, "Lists, dialogs and hubs"): create and edit come from `form.sections`; view is
  `dialogs.view.renderContent` (up to five sections, a `_components/<X>Detail.tsx`) or `dialogs.view.portal`
  (six or more); delete is `actionsConfig.standard.delete.confirmDialog`. A confirmation takes `icon`, `iconColor` and
  `subtitle` (a tinted header; the color comes from `variant`); for all of them, `<DialogDefaultsProvider confirmHeader='tinted'>`
  beside the shell, not an `icon` in each. `dialogs.*.urlParam` gives each
  dialog a deep link. A link to a record outside the loaded page has no list row: there the edit's `title` and header
  functions get only what `getForEdit` answers, so return the joined fields too or read them with `?.`. A window built directly on Radix (not on
  `DialogFrame`) returns the focus with `useReturnFocus()`. Never add `adicionar/`, `new/` or `[id]/editar/` routes.
- **Unsaved changes**: the create and edit dialogs ask before the page is left too (link, `router.push`, Back,
  closing the tab); write nothing for it. A form of your own inside a dialog (a portal section, `renderContent`, a field)
  calls `useDialogDirty(dirty)`, and `false` once saved. A dialog your own page opens by the address takes
  `urlParam='view'`, or Back closes it without asking. A form that is the page (a settings page) uses `useUnsavedChangesGuard({ page: true })`
  with `onDirtyChange={guard.setDirty}` and `{guard.dialog}`; never a `beforeunload` or `popstate` listener of your own.
  Its Save button goes in the page header with `formId='x' hideButtons` on the form and `<Button type='submit' form='x'>` in `actions`.
- **Rich text**: images are uploaded with `onUploadImage: file => Promise<url>` on the `richtext` field (button, paste and drop);
  a button that inserts a text at the cursor uses the `ref` of `RichTextEditorLazy` (`insertText`, `insertHtml`), never TipTap directly.
- **Test what a form sends** with `submittedValues(config.form, typed)` from `@telamonjs/ui/testing`: `{ values }` or `{ errors }`,
  by the code of the real submit, without rendering. Never import a file of the package's `dist`.
- **Detail hub**: `[id]/page.tsx` is allowed only as a read-only hub (`AdminTabs` or `AdminPortal` +
  `useTabUrlSync`, no form; `telamonjs lint` checks it). Its header is one compact line from the dialogs' header (`<DetailHeader item={data ?? null} error={error}
  config={header} actions={editButton} />`: icon, title and subtitle, the status and the stats as badges;
  at the right, always in this order, `config.actions`, the `actions` prop, then maximize), with an Edit
  button for writers (`actions`, primary, `Pencil`, last before maximize) that opens the list's edit dialog right there (`<CrudEditDialog config={xConfig}
  id open onOpenChange onSuccess />`: the same form, `dialogs.edit` and mutations as the list),
  then refetches the record. A data tab follows the view body's rule. In a monorepo the hub
  comes from `detail.tabs` in the module definition, and `[id]/tabs.ts` (owned) registers the tabs, each
  with an optional `permission`. Every tab and every menu entry carries an icon (a Lucide name: `icon` on
  each `tabs.ts` line and menu item); a detail page with many sections can use the rail instead of tabs
  (`detail.layout: 'rail'`, or by hand `AdminPortal` with `useTabUrlSync({ tabs, allowNone: true })`,
  `keepAlive={false}`, `mobileFill`, `padded: false` for lists; `variant='plain'` is a text rail with no launcher, and then no `allowNone`). A list inside a tab is `<ListPage config={x} embedded />`; inside another
  list's dialog, also pass `dialogUrlSync={false}`.
- **Permissions**: the app already mounts `PermissionsProvider` with the session's `can`
  (`src/lib/permissions.ts`, wired in `src/components/providers/LayoutProviders.tsx`). Gate with data, not
  with `if`s in JSX: `permission` on a menu item, `permissions: { view, create, edit, delete, export }` in
  the `CrudConfig`, `permission` on an `actionsConfig.custom` action or a hub tab
  (a denied `?tab=` in the URL is replaced by the tab shown when `onValueChange={setTab}` is passed as is). Hiding is UX only: the
  server checks the same code (`requirePermission` in a Route Handler, or the API's guard in a monorepo).
  Adding a permission: `AGENTS.md`, "Roles and permissions".

Before you call a screen done: `pnpm type-check` and `pnpm lint:telamonjs` with 0 errors, then open it in
the browser with a reload and a Back on a filtered URL.

## 9. When the framework falls short

Sometimes the installed version really lacks a prop, a hook or a fix. Then:

- Do not patch `node_modules`, do not commit a `link:` or `file:` dependency on a framework checkout, and do
  not copy framework source into the app. Each of these breaks silently on the next install or upgrade.
- Ask the framework maintainers: open an issue on https://github.com/telamonjs/telamonjs/issues, or, if
  this environment's `CLAUDE.md` documents a maintainer session, message it. Include the package and
  installed version, what is missing, why the app needs it, the evidence (the `.d.ts` lines you checked)
  and a minimal example of the call you would like to write.
- If the app cannot wait, keep the workaround small and in one place, and mark it
  `// TODO(telamonjs): <subject>` so the next upgrade finds and deletes it.
