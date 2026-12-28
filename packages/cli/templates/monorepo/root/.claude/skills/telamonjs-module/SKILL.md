---
name: telamonjs-module
description: >-
  How to add or change a module in a TelamonJS monorepo (apps/api + apps/web + packages/shared) with
  `pnpm telamonjs generate module` and the definitions in telamonjs/modules/*.ts, right the first time: the
  workflow (definition, generate, versioned Prisma migration, --check, integration spec), what goes in
  generated vs owned files, presets, and when to use each option (field types, ref and parent, readOnly vs
  insertOnly, server.fields, unique, index, list columns/search/sort/filters, list.toolbarFilters, list.extraFilters, list.status buttons with counts, list.reorder by dragging, list.empty, list.footer,
  description, detail tabs, menu, color and view stats of the dialogs, form sections and placeholders, spec values, own). Use it for any new entity, table, CRUD, sub-resource,
  status filter, field, column or unique constraint in this repo, even when the user only says "add a model",
  "add a status to invoices", "the spec fails", "a log the server writes" or "regenerate". When the
  framework seems to lack something, read the last section before working around it.
---

# Modules with `telamonjs generate module`

The root `AGENTS.md` is the contract (layout, RBAC, Prisma in `packages/shared`, the generate rules). Read
it before the first edit of a session. This skill is the module workflow and the choice of options. What
goes inside a screen (filters, badges, dates, dialogs) is the `telamonjs-ui` skill in `apps/web`.

Every command below runs from the workspace root.

## 1. Evidence: the installed types

A definition key that does not exist is refused when the definitions load, and a key from a newer CLI
does not exist in yours. The truth is the version this repo has installed:

```bash
grep '"version"' node_modules/@telamonjs/cli/package.json
less node_modules/@telamonjs/cli/dist/module/index.d.ts          # every option, with its JSDoc
grep -n "readOnly\|interface ModuleListStatus" -A12 node_modules/@telamonjs/cli/dist/module/index.d.ts
```

- `node_modules/@telamonjs/cli/README.md`, section "Generate modules from definitions": the field type
  table, every definition key, generated vs owned files, messages, integration specs, status buttons,
  presets and their slots.
- A worked run with its output (`MODULE.md`) and the guide describe `main`, which may be ahead of your
  install: https://github.com/telamonjs/telamonjs/blob/main/packages/cli/src/commands/generate/MODULE.md
  and https://telamonjs.com/docs/guides/generate-module.
- `readOnly`, `list.status`, `list.toolbarFilters`, `list.extraFilters`, `list.rowHref`, `list.reorder`, `list.empty`, date ranges in `list.filters`, `open` enums, `description`, `color`, `view`, `form` and `placeholder` are recent. If the `.d.ts` lacks one, upgrade
  `@telamonjs/cli` (root `devDependencies`) instead of imitating it by hand.

## 2. The workflow

1. **Write or change the definition**: `telamonjs/modules/<name>.ts`, the file name equal to `name`,
   `export default defineModule({ ... })` from `@telamonjs/cli/module`. Labels are written in the source
   locale (`i18n.source` in `telamonjs.config.ts`, default `pt-BR`); the run copies them to the other
   locales for translation.
2. **Generate**: `pnpm telamonjs generate module --diff` to see the change, then
   `pnpm telamonjs generate module`. Run it without names: a `ref` or `parent` also changes the parent
   module (its model's inverse relation, its spec, its `tabs.ts`), and a no-name run is always complete.
   Invalid definitions stop the run before anything is written; each error names the file and the key.
3. **Migrate, versioned**: `pnpm db:migrate --name add-invoices` (`prisma migrate dev` in
   `packages/shared`). Commit the migration folder with the module. Not `pnpm db:push`: it leaves no
   migration, so CI, the test database and production never get the change. A new required column on a
   table that has rows needs a `default` (or `optional: true`), or the migration fails.
   **First migration of an app bootstrapped with `db:push`** (the scaffold's quick start until `db:migrate --name init` replaced it): tables that
   exist in the database but in no migration make `migrate dev` report drift and offer a reset, which wipes
   the data. Check with `prisma migrate status` first; if it drifts, write a baseline migration for the
   existing tables (`prisma migrate diff --from-migrations ... --to-schema ... --script`, which needs
   `datasource.shadowDatabaseUrl` in `prisma.config.ts`), mark it and the scaffold's own `..._init` applied
   with `prisma migrate resolve --applied <name>`, and only then create the new migration.
4. **Seed the permissions**: `pnpm db:seed` syncs the new `<name>.read` / `<name>.write` codes and grants
   them to `admin`.
5. **Check**: `pnpm telamonjs generate module --check` exits 0 (1 = stale output or a hand-edited generated
   file), then `pnpm type-check`, `pnpm test` and `pnpm lint:telamonjs`.
6. **Integration spec**, against a migrated test database (`DATABASE_URL`; rows are created and deleted):

   ```bash
   TEST_INTEGRATION=1 pnpm --filter ./apps/api test -- --runInBand invoices.int.spec
   ```

   Run the parent's and children's specs too when a `ref` changed. Business rules get their own tests in
   the owned `<name>.spec.ts`.

## 3. What goes where

**Generated files are never edited.** Their first lines say `@generated by telamonjs generate module` and
name the owned file to change instead. A hand edit makes the next run refuse to write anything, and
`--check` fails CI. `--force` overwrites the edit (it is lost); it is not a fix.

| You need | Put it in |
| --- | --- |
| A field, column, filter, unique, tab, menu entry | the definition, then regenerate |
| A business rule (computed value, allowed transition, side effect) | owned `apps/api/src/modules/<name>/<name>.service.ts`: override `beforeCreate`, `beforeUpdate`, `beforeDelete`, `toOutput`, `scope`, `listWhere`, `findParent` (the base class is in `generated/`; read its hooks there) |
| A rule that depends on who asks (only managers see a column, each seller lists their own rows) | the same owned service, with `currentUser()` inside `listWhere`, `scope` or `toOutput` (example below) |
| A filter that is not a field (expiring, answered in the last N days) | `list.extraFilters` in the definition for the control, `listWhere(query)` in the owned service for the rule |
| A column, action, dialog header or view body change | owned `apps/web/src/app/admin/<name>/config.custom.tsx`: `customize(baseConfig)` returns the `CrudConfig` changed |
| A detail tab's content | the owned `_components/<Id>Tab.tsx` stub; `[id]/tabs.ts` is owned too |
| Tests of the rules | owned `<name>.spec.ts`; the generated `generated/<name>.int.spec.ts` holds the HTTP contract |
| A screen that outgrows the seams | `own: ['page.tsx']` in the definition: created once, never rewritten, ignored by `--check`. Also takes over `'<name>.int.spec.ts'` or any other generated file name |
| A convention for every module (tenancy, audit columns, an extra validator) | a preset (below), never the same code repeated in each module |

**Who asks.** The hooks do not receive the request, and need no interceptor or context of your own:

```ts
import { currentUser } from '@telamonjs/auth/nest'

// apps/api/src/modules/invoices/invoices.service.ts, inside the class
protected async listWhere(): Promise<Prisma.InvoiceWhereInput> {
  const { id, permissions } = currentUser()
  return permissions.includes('invoices.manage') ? {} : { sellerId: id }
}

protected toOutput(row: InvoiceRow) {
  const output = super.toOutput(row)
  return currentUser().permissions.includes('invoices.manage') ? output : { ...output, margin: null }
}
```

`listWhere` narrows only the list and its counts; `scope()` with the same condition also confines read,
update and delete. `currentUser()` throws without `RequestUserInterceptor` (in `AppModule` of a new app;
in an older one add `{ provide: APP_INTERCEPTOR, useClass: RequestUserInterceptor }` before the other
interceptors) and on a route without a session (`optionalCurrentUser()` answers `null` there). A job, script
or test calls the service inside `runAsUser(user, fn)`. Never cache such an answer across people. The
generated spec creates rows with one user and lists them with another, so a rule by owner fails its list
cases: take the spec over with `own` and give both tokens what the rule asks.

An owned file no longer follows the generator: an owned `page.tsx` does not get the list header or the
`list.status` buttons of a later CLI. Own the smallest file that solves the problem, and diff it against
a fresh generation when you upgrade.

**Presets**: `definePreset({ ... })` in `presets` of `telamonjs.config.ts` (`defineConfig`). The usual
tenant preset: `model.fields` adds the tenant column and relation, `model.unique` prefixes it to every
unique, `fragments['service.createData']` fills it on create, `fragments['service.where']` confines list,
read, update and delete, `parentWhere` confines the lookup of a ref's parent (a parent of another tenant
is a 404 or 400), `specParentWhere` makes the generated spec pick a parent row of the right tenant, and
`fragments['spec.setup']` gives the spec's tokens the tenant claim. The slots are fixed (`MODULE_SLOTS`
in the `.d.ts`); a whole template can be replaced by id (`MODULE_TEMPLATES`). The README has a complete
tenant preset to start from.

## 4. Choosing options

Shape of a definition (labels in English here, so this app would set `i18n: { source: 'en' }`):

```ts
import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'invoices',
  model: 'Invoice',
  label: { one: 'Invoice', other: 'Invoices', new: 'New invoice' },
  description: 'Invoices issued to customers, with their due date and payment status.',
  display: 'number',
  fields: {
    customer: { type: 'ref', module: 'customers', label: 'Customer' },
    number: { type: 'text', label: 'Number', maxLength: 20, transform: 'upper' },
    status: { type: 'enum', label: 'Status', values: { open: 'Open', paid: 'Paid', cancelled: 'Cancelled' }, default: 'open' },
    dueOn: { type: 'date', label: 'Due date', placeholder: 'mm/dd/yyyy' },
    total: { type: 'money', label: 'Total', min: 0 },
  },
  form: {
    sections: [
      { label: 'Invoice', icon: 'Receipt', fields: ['number', 'customer', 'status'] },
      { label: 'Payment', description: 'Amount and due date', icon: 'Wallet', fields: ['total', 'dueOn'] },
    ],
  },
  unique: [{ fields: ['number'], message: 'An invoice with this number already exists' }],
  index: [['status', 'dueOn']],
  list: {
    columns: ['number', 'customer', 'status', 'dueOn', 'total'],
    search: ['number'],
    sort: { by: 'dueOn', order: 'asc' },
    filters: ['customer', 'status'],
    status: { field: 'status', default: 'open', tones: { open: 'warning', paid: 'success', cancelled: 'danger' } },
  },
  detail: { tabs: [{ id: 'data', label: 'Details', order: 10 }] },
  menu: { icon: 'Receipt', group: 'Billing', order: 20 },
  color: 'emerald',
  view: { stats: ['total', 'dueOn'] },
})
```

- **Field types** (`ModuleFieldType` and each `*Field` interface in the `.d.ts`): `date` for a calendar
  day (due, birth; a `'YYYY-MM-DD'` string on the wire), `datetime` for an instant, `money` for amounts
  (integer cents), `decimal` for measures, `enum` for a closed list (stored as text: a new value needs no
  migration; `multiple: true` for tags; `open: { validator, options }` when users create values at runtime: the app gives
  the DTO decorator, the options loader and the messages `<name>.options.<field>.<value>` of its values), `json` only for data nobody filters or sorts. Every field is
  required unless `optional: true`; `hidden: ['list' | 'form']` keeps it out of one place.
- **`ref`**: a many-to-one link, stored as `<field>Id`. `module` names another definition; a hand-written
  model also needs `model`, `client` and `display`. A ref to the module itself (a tree) must be optional.
- **`parent`**: when the child is listed inside the parent's detail page (an order's items, an invoice's
  payments). `field` is the `ref`, and it must also be in `list.filters`. `tab` adds the tab, so the parent
  needs `detail.tabs`. `standalone: false` when the child has no page or menu entry of its own. An array of
  parents makes a join module listed under each.
- **`readOnly: true`**: rows only the server writes (an audit-like log, events, imported data). The API
  has `GET` list and `GET /:id` only, there is no write permission, no form, no "New" button; your server
  code writes the rows with Prisma. A code your hand-written endpoints check (`orders.write` for an owned
  `POST /orders/close`) goes in `permissions.extra: [{ code, description }]`, or the next run drops it from
  `rbac.ts` as a stale default (for example from another module's owned service:
  `this.prisma.client.invoiceEvent.create(...)`). When the row records a change of the parent (a status
  history), write it in the SAME Prisma call as the change, so both are saved or neither: return a nested
  write from the parent's `beforeUpdate` (`{ ...data, events: { create: { from, to } } }`, comparing with
  the current row you read there). Writing it after `super.update()` can leave a change without its row.
- **`insertOnly: true`**: users create rows and nobody updates or deletes them (a payment, a reading).
  The API keeps `POST`. Never use it for server-written rows: it ships a create form and endpoint users
  should not have. The two cannot be combined.
- **`server.fields`**: Prisma columns the API never sends or accepts (a hash, a counter, a token). The owned
  service sets them in `beforeCreate` / `beforeUpdate`. A `readOnly` module's spec seeds rows through
  Prisma, so a required server column needs its value in `spec.body` there.
- **`unique`**: a business key (`number`, `[customer, number]`), answered with 409 and your `message`.
  `where` makes it partial (`{ status: 'active' }`: one active row per key) and needs
  `previewFeatures = ["partialIndexes"]` in the Prisma generator block (the run warns).
- **`index`**: the columns your list filters and sorts by on large tables (`[['status', 'dueOn']]`).
  Every `ref` column is already indexed; add the composite ones your real queries need.
- **`list.columns`** (default every field but `json`), **`search`** (text fields only), **`sort`** (one
  field, or `createdAt` / `updatedAt`; default `createdAt desc`), **`filters`** (`date` and `datetime` fields and
  `createdAt`: a date range with shortcuts, never a hand-written one; `ref`, `enum` and
  `boolean` fields; each becomes a URL parameter and a control).
- **`list.status`**: a short single enum the user switches between (open / paid / cancelled). Buttons with
  a row count each, then "All" last (`allLabel: 'All invoices'` renames that button); the field must be in `list.filters`. `groups` when several values make
  one slice (`{ active: { label: 'In progress', values: ['draft', 'sent'] } }`; the id is neither a value
  nor `all`), `default` for the slice the list opens on (the one that needs action; must be a button, not a
  `more` value), `more` for rare values (moved to the Filters panel), `tones` for the color (`neutral`,
  `info`, `success`, `warning`, `danger`, `purple`; a value takes its group's). The tones become one map in
  `config.tsx` (`statusTones`) that colors the buttons' dots, the status column (a `StatusBadge`) and the
  dialog header badge; an untoned value is neutral. Do not hand-write a second color map. The API gets
  `GET /<name>/<field>-counts`; do not write a counts endpoint or count loaded rows by hand. A `boolean`
  (an `active` flag) works too: `labels: { true: 'Active', false: 'Inactive' }` names its two buttons, in the
  order written, and the badge, `default`/`tones` use `'true'`/`'false'`, no `groups` nor `more`. Do not migrate a boolean to
  an enum just to get the buttons.
- **`list.toolbarFilters`**: the filters in sight, by name (`['unit', 'urgent']`): a toolbar select each, after
  the status buttons; the others go in the Filters panel. For the one or two the user changes all day, not for
  every filter. `ref`, `enum` or `boolean` of `list.filters`, not a date nor the status field. Same URL
  parameter as in the panel, no chip. A `ref` offers its first 100 rows there: leave a big parent in the
  panel, which searches on the server. Do not own `page.tsx` just to move a filter to the toolbar.
- **`list.extraFilters`**: a filter that is no column's value: `{ expiring: { label: 'Expiring', type:
  'boolean' } }` or `{ answeredDays: { label: 'Answered', options: { '7': 'Last 7 days' } } }`. The key is
  the query parameter. It comes with the Filters panel, the chip and the URL; you write the rule in
  `listWhere(query)` of the owned service. A request with a parameter `listWhere` does not read answers 501
  (and the generated spec fails), so write the rule in the same change. Do not add a fake field or a
  toolbar filter by hand for it.
- **`list.reorder: { field, within? }`**: rows the user orders (the stages of a pipeline, the lessons of a
  course). Never give the user an "Order" number to type. `field` is a required `int` position the server
  writes (0..n-1, a new row last): out of the form and the DTOs, a column only if `list.columns` names it,
  the default sort. `within` is the required `ref` of `list.filters` the order lives inside. The API gets
  `PATCH /<name>/reorder` (the rows on screen of one group, in order: they take the places they held, the
  rows a filter hides keep theirs; 400 on two parents); a status filter or a search leaves dragging on, the
  list page drags once filtered by the parent, its detail tab at once. Needs `@telamonjs/ui` >= 1.61.0 in
  the app. Not with `readOnly`/`insertOnly`, an optional field or a `unique` holding it.
- **`list.empty: { title, description?, icon? }`**: the empty list's own text (source language, like
  labels) and icon. Without it the empty state still shows the module's icon with the library's texts.
- **`list.footer`**: a fixed note in the list's status bar, after the row count (`'Amounts include taxes'`).
  Messages get `<name>.footer`. For a total of the filter, pass `footerContent`
  in an owned page instead (`own: ['page.tsx']`).
- **`description`**: one sentence under the title in the list page header, saying what the list is for.
- **`label.new`**: the create dialog's title and the create button's text (`'New invoice'`), written out
  because its form (gender, word order) varies by language; without it the title is `label.one` and the
  button reads "New". Messages get `<name>.new`. Needs `@telamonjs/ui` >= 1.75.0 in the app.
- **`label.counter: { one, other }`**: the noun after the row count when the title is not the plural of the
  rows (`'Catalog'` would read "3 catalog"; with `{ one: 'item', other: 'items' }`, "3 items").
- **`counter`** (generated): `{count, plural, =0 {# invoices} one {# invoice} other {# invoices}}`. Keep
  the `=0` branch in the plural form when editing a counter by hand: some locales read 0 as `one`.
- **`detail.tabs`**: when a record has more than its form (children, history, a summary). The tab with id
  `data` shows the fields; any other id gets an owned stub to fill.
- **`detail.layout: 'rail'`** puts the hub's sections on a vertical rail with icons (`AdminPortal`, an "All
  sections" launcher first) instead of horizontal tabs (`'tabs'`, the default). Every tab carries an icon
  either way: the generator writes `icon` on each line it adds to `tabs.ts` (`FileText` for `data`, the
  child's module icon for a sub-resource); give an owned tab its own `icon` (and `color` for the rail) there.
  `detail.defaultTab: 'data'` (rail only) opens the hub on that section instead of the launcher, which stays on
  the rail at `?tab=all` (a declared or sub-resource tab id; never a tab named `all`).
- **`menu`**: `icon` is a name from `apps/web/src/lib/icons.ts`; add the icon there, or it renders as a
  circle. `group` and `order` place the entry. The icon also heads the module's dialogs. `entry: false`
  writes no entry for the module; `defineConfig({ menu: false })`, for none (a menu written elsewhere).
- **The dialogs come with the list.** A row click opens the view dialog, edit and delete in its footer
  when the row allows them; every list has it, `readOnly` ones too. View, edit and create share a header
  built from the definition: the icon, the `display` field as title (an enum by its label), a second column as subtitle, the
  `list.status` value as a badge in the same tone as its list column. The view's body shows the other
  fields, label above value, and leaves out empty ones and anything the header shows. Inside a parent's
  tab the create dialog says the parent's name under its title. Do not hand-write
  any of it; change a part in `config.custom.tsx` only when the definition cannot say it.
- **Row actions**: one inline action at most, the rest in the row's "..." menu. With `detail`, the "Open
  record" arrow is the inline one (the view's header offers it too); without it, view, edit and delete
  are all in the menu. `list.rowHref: true` (needs `detail`) makes the row itself a link to the detail page,
  for a module people open to work in rather than to peek at; the view moves to the menu. Do not put an eye or a trash button back on every row.
- **The detail hub's header** is the view dialog's header drawn as one compact line (`DetailHeader`):
  icon, title and subtitle, the status and the stats as badges, and at the right, always in this order,
  the view header's extra `actions`, Edit (for writers; opens the list's edit dialog on the page), then
  maximize. Never put stat cards back above the tabs. Its data tab follows the view's body.
- **Customize dialogs once, in `config.custom.tsx`**: the list and the detail hub both follow (view header,
  `getForView`, the edit dialog's sections, `useTabs`, header and size). Never patch the hub for it.
- **`color`**: the icon color of those headers (`'emerald'`, any ui `ColorPreset`). Default: the first
  parent's, else `'blue'`. A child without a menu also takes its parent's icon.
- **`view: { stats }`**: up to 4 fields shown as stat cards in the view dialog's header (an amount, a due
  date, a count): the numbers someone opens the record for. Not `json`, `datetime` or a multiple enum.
- **`form: { sections, tabs }`**: group the form's fields under titled sections (`label`, optional
  `description` and a Lucide `icon`), each listing its fields in display order. Every form field goes in
  exactly one section; a field missing from all of them is refused, so a new field means choosing its
  section. `tabs: true` (two or more sections) shows a tab per section. `column: 1` on the
  sections of the left, then `column: 2` on those of the right: a long form in two columns instead of tabs
  (one on a phone). Without `sections`: one "Details"
  section. Not with `readOnly`.
- **`placeholder`** on a field: source-language text showing the expected format (`'00000-000'`), copied
  to every locale like labels. Not on a `boolean`.
- **`spec: { body, change }`**: when a business rule refuses random values. `body` is an object expression
  merged over the generated body `b` wherever this module is created (also as another module's parent);
  `change` replaces the PATCH body of the CRUD case. In scope: `api`, `b`, `uniq()`, `parent(module)` for
  `body`; `api`, `body`, `row`, `uniq()` for `change`. Example:
  `spec: { body: '{ endsOn: b.startsOn }', change: '{ notes: "changed" }' }`. A text whose `pattern`
  the generator cannot sample also gets its value from `body`. `together: [['operator', 'product']]`:
  refs that must match each other (a product of the chosen operator); the 409 case of a unique copies
  the whole group from the first row.
- **`spec: { remove }`**: how a row of this module is deleted after the suite, in every spec that creates
  one (its own, its parents', its children's), when a plain delete through Prisma fails (a history row
  points at it). One expression, with `api`, `id` and `tokens` in scope:

  ```ts
  spec: {
    remove: `api.prisma.$transaction([
      api.prisma.invoiceEvent.deleteMany({ where: { invoiceId: id } }),
      api.prisma.invoice.deleteMany({ where: { id } }),
    ])`,
  },
  ```

  The module's own spec then stops calling DELETE (an `it.todo`): test what it answers in the owned
  `<name>.spec.ts`. Set it too when the owned service refuses DELETE, or the generated case fails.

## 5. Known pitfalls

- **A `parent.field` missing from `list.filters`** is refused: "add "customer" to list.filters: a
  sub-resource is listed through ?customerId=". Same for `list.status.field`.
- **Random spec values break business rules.** The generated spec builds bodies with random dates,
  numbers and the first enum value. If the owned service refuses them (end before start, a status that
  needs a field), give the values with `spec.body` / `spec.change`; do not weaken the rule.
- **"rows of this suite are still in the database"**: the generated spec deletes what it created through
  Prisma and names the rows a foreign key kept. The usual cause is a row your service writes on its own (a
  history, a movement) with `onDelete: Restrict`. Delete it first in the definition's `spec.remove`
  (a module without a definition: `removers['name'] = async (id) => { ... }` in a preset's `spec.setup`,
  which wins over `spec.remove`); do not weaken the constraint. A line `api.close(): ... test user(s)
  still in the database` is the same for the users the harness signs in as: something your code wrote points
  at them. A Prisma client extended
  for soft deletion or tenancy only marks or skips the rows, without an error: return the plain client as
  `prisma` in `apps/api/test/int-harness.ts`.
- **A `unique` on the parent ref alone** (one child per parent) conflicts with the generated case
  "lists only the rows of one <parent>", which creates a second row under the same parent and gets 409.
  Take the spec over with `own: ['<name>.int.spec.ts']` and keep that case adapted.
- **A text `pattern` the spec cannot sample.** The spec derives values from literals, `\d`, `\w`,
  `[...]` classes and quantifiers only. Groups, alternation, `.` or a negated class make every body
  `fail(...)` with "no value derived from the pattern", and `spec.body` does not help (the generated body
  is built first). Simplify the pattern (`^[A-Z]{3}-\d{4}$` works), or replace the module's `bodies` entry
  in a preset's `spec.setup`, or own the spec.
- **`list.columns` cannot name `createdAt` or `updatedAt`**: only definition fields. Sort by them with
  `list.sort`; to show one, add the column in `config.custom.tsx`.
- **Rows that open in place** have no key in the definition: `customize()` in `config.custom.tsx` returns
  `list: { ...config.list, expand: { render: (row) => <OrderItems orderId={row.id} /> } }`.
- **After adding a `ref`, regenerate the parent too.** A run that names only the child leaves the parent's
  model and spec stale; `--check` lists them. Run without names.
- **Deleting a definition removes nothing.** Run without names: the output names what is left, by file (the
  generated files, the model, the other side of its relations, the lines in `app.module.ts`, `rbac.ts`, the
  menu and the parents' `tabs.ts`). Delete them and your own files beside them, then migrate the table away.
- **A CLI upgrade changes generated output** (`page.tsx` above all: header, filters, URL state). After
  upgrading, run `pnpm telamonjs generate module --diff`, review the diff, regenerate and commit it with the
  upgrade; `--check` fails until you do. Owned files keep their old shape: compare them with what the new
  CLI generates.
- **A new required field on a table with rows** fails the migration without a `default`.

## 6. When the framework falls short

Sometimes the installed version really lacks an option, a slot or a fix. Then:

- Do not patch `node_modules`, do not commit a `link:` or `file:` dependency on a framework checkout, and do
  not copy framework source into the app. Each of these breaks silently on the next install or upgrade.
- Ask the framework maintainers: open an issue on https://github.com/telamonjs/telamonjs/issues, or, if
  this environment's `CLAUDE.md` documents a maintainer session, message it. Include the package and
  installed version, what is missing, why the app needs it, the evidence (the `.d.ts` lines you checked)
  and a minimal example of the definition you would like to write.
- If the app cannot wait, keep the workaround small and in one place (an owned file, a preset, or one
  `own` entry), and mark it `// TODO(telamonjs): <subject>` so the next upgrade finds and deletes it.
