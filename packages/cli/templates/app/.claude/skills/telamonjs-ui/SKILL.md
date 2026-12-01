---
name: telamonjs-ui
description: >-
  How to build admin screens in an app that consumes @telamonjs/ui (a single-package app or the apps/web of a
  TelamonJS monorepo) right the first time: the evidence rule against the installed .d.ts, ListPage filters
  (status buttons with dots and counts, the Filters panel, filter state in the URL), infinite scroll and
  PaginatedResponse, one status map per module, date-only values that must not shift with the time zone,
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

- No `'select'` field type: `'relationship'`. Its options (and `multiselect`'s) come from `loadField`.
- Field props are `label` and `description`; full width is `span`, not `className: 'w-full'` (CSS Grid).
- `config.tsx` starts with `'use client'`.
- `queryFn` resolves `PaginatedResponse<T>`; `mutationFn` resolves `{ success, data? }`.
- Nested CRUD gets the data first: `create(data, { id: parentId })`, `update(data, { id, itemId })`.
- The shell is `AdminShell`; menu icons are strings resolved by the app's icon registry.
- Text slots are `I18nText`: a `msg()` read without `useText()` renders as `[object Object]`.
- Do not select from a Zustand store with a dynamic selector inside a custom hook (infinite loop).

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
`defaultValue`, and "All" comes last).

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
     { kind: 'dateRange', param: 'due', label: 'Due date' },
     { kind: 'text', param: 'doc', apiKey: 'document', label: 'Document' },
   ]

   export function OrdersList() {
     const { values, filtersPanel, activeFilters, onClearFilters } = useUrlFilters(FILTERS)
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

**Content above the list** (an alert, a totals bar, a status panel) goes in the `header` prop, not in a
sibling element: a sibling breaks the list's height and pushes the footer off screen. Totals of the current
filter can also go in `footerContent`.

**In a monorepo module**, `page.tsx` and `config.tsx` are generated: never edit a file whose header says
`@generated by telamonjs generate module`. An enum in the definition's `list.filters` already gets a
toolbar filter. To change how it renders (buttons, dots, `urlSync`), take the page over with
`own: ['page.tsx']` in `telamonjs/modules/<name>.ts`, rerun `pnpm telamonjs generate module` from the
workspace root, then edit the owned file. Config changes go in `config.custom.tsx` (`customize()`).

## 4. One status map per module

An enum is shown in at least three places: the column, the toolbar filter and the detail header. Keep one
map per module, next to its `config.tsx`, and read it from all of them, so a new status or a new color is a
one-line change.

```tsx
'use client'

import { StatusBadge, type BadgeVariant } from '@telamonjs/ui'
import { msg, useText, type I18nText } from '@telamonjs/ui/i18n'
import { getIcon, type LucideIcon } from '@/lib/icons'
import type { OrderStatus } from '@/lib/api/orders-client'

interface StatusMeta {
  variant: BadgeVariant
  label: I18nText
  dot: string
  icon: LucideIcon
}

export const ORDER_STATUS: Record<OrderStatus, StatusMeta> = {
  OPEN: { variant: 'outline', label: msg('orders.status.open'), dot: 'bg-amber-500', icon: getIcon('Clock') },
  PAID: { variant: 'default', label: msg('orders.status.paid'), dot: 'bg-green-500', icon: getIcon('CheckCircle2') },
  CANCELED: { variant: 'destructive', label: msg('orders.status.canceled'), dot: 'bg-red-500', icon: getIcon('XCircle') },
}

const entries = Object.entries(ORDER_STATUS) as Array<[OrderStatus, StatusMeta]>

/** Toolbar filter options (section 3). */
export const orderStatusOptions = entries.map(([value, s]) => ({ value, label: s.label, dot: s.dot }))

/** `dialogs.view.headerConfig.badge` */
export const orderStatusBadge = {
  field: 'status',
  variants: Object.fromEntries(entries.map(([v, s]) => [v, s.variant])),
  labels: Object.fromEntries(entries.map(([v, s]) => [v, s.label])),
}

/** Column cell and detail: `cell: ({ row }) => <OrderStatusBadge status={row.original.status} />` */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const text = useText()
  const s = ORDER_STATUS[status]
  return <StatusBadge variant={s.variant} label={text(s.label)} icon={<s.icon className='h-3 w-3' />} />
}
```

- `variant` uses `BadgeVariant` because the dialog header badge accepts only those values; `StatusBadge`
  also takes `success` and `warning`, which the header would not understand.
- `StatusBadge`'s `label` takes `I18nText` from the next ui minor on. Check `StatusBadgeProps` in the
  installed `.d.ts`: when it says `I18nText`, pass `s.label` directly and drop `useText`; when it says
  `string`, resolve it as above.
- Icons come from the app's registry (`getIcon` in `src/lib/icons.ts`; add the names you use there), and
  the map is the one place where status colors are written.
- The badge component calls a hook, so it is a component rendered by the cell, never a function called
  inside `cell`.

## 5. Dates

Use `useFormat()` from `@telamonjs/ui/i18n` in client components; it follows the provider's locale and time
zone. Never `toLocaleDateString('pt-BR')` or a hardcoded date-fns locale in new code (the template's
`formatDate` in `src/lib/utils.ts` is a fixed-locale timestamp helper; do not reuse it for new columns).

| The value is | Example | Format with |
| --- | --- | --- |
| an instant (created, paid, sent at) | `2026-03-08T14:05:00Z` | `fmt.date(v)`, `fmt.dateTime(v)`, `fmt.relative(v)` |
| a calendar day (due, birth, start date) | Prisma `@db.Date`, `2026-03-08` | `fmt.civilDate(v)` |

A calendar day is stored as midnight UTC. `fmt.date` converts it to the user's time zone, so anyone west of
UTC sees the previous day. `civilDate` formats it with no time zone applied (it takes a `Date`, a
`YYYY-MM-DD` string or a midnight-UTC ISO string, and returns `''` for null or invalid values). Keep the
value as it came from the API; do not `new Date()` it in the client first.

`civilDate` ships in the next ui minor. Check the installed `.d.ts`. If it is not there yet, upgrade
`@telamonjs/ui`; if you cannot, add one local helper (not one per column) that formats with
`useFormatter().dateTime(d, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })` from
`next-intl`, marked `// TODO(telamonjs): civilDate`, and replace it after the upgrade.

## 6. i18n

- In `config.tsx` (no hooks) every text slot is `msg('orders.key')` (`I18nText`). Inside JSX in a cell,
  render `<Msg k='orders.key' />`. A component that reads a slot of type `I18nText` resolves it with
  `const text = useText()` and `text(slot)`.
- Messages with numbers use ICU in the JSON (`"counter": "{count, plural, one {# order} other {# orders}}"`)
  and `msg(key, { count })` in code.
- Every new key goes into every locale file of the app (`messages/*.json`, or `messages/<locale>/` when the
  app uses one file per namespace). `AGENTS.md`, section "i18n", has the rules.

## 7. UX defaults: rich headers and the row click

A list is not done with a plain title on a white dialog. Every module gets:

- **One `headerConfig` for view, edit and create**: the module's icon (a registry string) and color, the
  record's name as title, a second field as subtitle, the status as a badge with the same tones as the
  list's buttons (section 4's map), and stat cards in the view. The edit form drops the stats by itself;
  create spreads it with a static title (an item-less header ignores the badge).
- **A row click opens `dialogs.view`** (a quick look): `ListPage` wires it whenever `dialogs.view` exists.
  Keep `actionsConfig.standard.view` as an icon button too, for keyboard users. Edit and delete appear in
  the view's footer when the row allows them; do not add your own buttons. A detail hub is reached by an
  `actionsConfig.custom` action with `href`, not by the row click.

```tsx
const header: DialogHeaderConfig<Order> = {
  icon: 'Receipt',
  iconColor: 'emerald',
  title: (o) => o.number,
  subtitle: (o) => o.customer.name,
  badge: { field: 'status', variants: { open: 'outline', paid: 'default' }, getLabel: (o) => msg(`orders.options.status.${o.status}`) },
  stats: { items: [{ label: msg('orders.fields.total'), value: (o) => o.total, icon: 'DollarSign', color: 'emerald' }] },
}

dialogs: {
  view: { urlParam: 'view', title: (o) => o.number, headerConfig: header, renderContent: (o) => <OrderDetail order={o} /> },
  edit: { urlParam: 'edit', title: (o) => o.number, headerConfig: header },
  create: { urlParam: 'create', title: msg('orders.one'), headerConfig: { ...header, title: msg('orders.one') } },
},
```

A stat `value` is text, a number or a `msg()`: format it there, it is not a component (no hooks). In a
monorepo all of this is generated from the definition (`menu.icon`, `color`, `display`, `list.status`,
`view.stats`); see the `telamonjs-module` skill before writing it by hand.

## 8. Dialogs, the detail hub and permissions

- **Dialogs** (`AGENTS.md`, "Lists, dialogs and hubs"): create and edit come from `form.sections`; view is
  `dialogs.view.renderContent` (up to five sections, a `_components/<X>Detail.tsx`) or `dialogs.view.portal`
  (six or more); delete is `actionsConfig.standard.delete.confirmDialog`. `dialogs.*.urlParam` gives each
  dialog a deep link. Never add `adicionar/`, `new/` or `[id]/editar/` routes.
- **Detail hub**: `[id]/page.tsx` is allowed only as a read-only hub (`AdminTabs` + `useTabUrlSync`, no
  form; `telamonjs lint` checks it). Records are still edited in the list's dialogs. In a monorepo the hub
  comes from `detail.tabs` in the module definition, and `[id]/tabs.ts` (owned) registers the tabs, each
  with an optional `permission`. A list inside a tab is `<ListPage config={x} embedded />`; inside another
  list's dialog, also pass `dialogUrlSync={false}`.
- **Permissions**: the app already mounts `PermissionsProvider` with the session's `can`
  (`src/lib/permissions.ts`, wired in `src/components/providers/LayoutProviders.tsx`). Gate with data, not
  with `if`s in JSX: `permission` on a menu item, `permissions: { view, create, edit, delete, export }` in
  the `CrudConfig`, `permission` on an `actionsConfig.custom` action or a hub tab. Hiding is UX only: the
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
