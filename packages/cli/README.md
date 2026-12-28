<a href="https://github.com/telamonjs/telamonjs"><img alt="TelamonJS" src="https://cdn.jsdelivr.net/gh/telamonjs/telamonjs@main/.github/assets/logo-mark.svg" height="40"></a>

# @telamonjs/cli

[![npm](https://img.shields.io/npm/v/@telamonjs/cli.svg)](https://www.npmjs.com/package/@telamonjs/cli) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/telamonjs/telamonjs/blob/main/LICENSE)

Scaffolding for TelamonJS apps: create a ready-to-run Next.js admin wired to
`@telamonjs/ui`, generate CRUD modules from your Prisma schema, add admin-kit
modules (audit log, system parameters), lint admin modules against the
framework conventions and manage database dumps.

<!-- generated:entries -->
- `create-telamonjs-app` (bin)
- `telamonjs` (bin)
- `@telamonjs/cli/module`
- `@telamonjs/cli/package.json` (file `./package.json`)

Every name each entry point exports, runtime and types: [Public API index](https://github.com/telamonjs/telamonjs/blob/main/docs/exports.md).
<!-- /generated:entries -->

## Create an app

```bash
npx -p @telamonjs/cli create-telamonjs-app my-admin
# or, with the CLI installed globally
pnpm add -g @telamonjs/cli && telamonjs create my-admin
```

`create-telamonjs-app <name>` is the same as `telamonjs create <name>`. Run
`create-telamonjs-app` or `telamonjs` with no arguments (or `telamonjs wizard`)
to get the **wizard**: it asks for the name, the database, the port, single app
or monorepo, and whether to install dependencies and initialize git.

| Option | Default | What it does |
| --- | --- | --- |
| `-p, --provider <provider>` | `postgresql` | Database provider: `postgresql` or `mysql` |
| `--port <port>` | `3001` | Development server port |
| `--monorepo` | off | pnpm monorepo (`apps/web`, `apps/api`, `apps/jobs`, `packages/shared`) instead of a single Next.js app |
| `--skip-install` | off | Skip dependency installation |
| `--skip-git` | off | Skip git initialization |

You get a reference `CrudConfig` module, the `AdminShell` layout with a typed
menu, NextAuth v5 sign-in, database-backed roles and permissions (role CRUD,
a permission matrix, multi-role users, permissions in the JWT with
`@telamonjs/permissions`), a Prisma schema with docker-compose for the
database, the Tailwind preset and pt-BR (default), en and es messages with a
language switcher. The CLI prints the remaining steps (database, env, seed)
when it finishes. The app pins `@telamonjs/cli` as a devDependency, so the
commands below also run locally, for example `pnpm telamonjs lint`.

## Generate CRUD from Prisma

```bash
telamonjs generate crud products --model Product
```

The generator for single-package apps (in a monorepo, prefer `generate module`
below).

Reads the Prisma schema (`package.json#prisma.schema`, `prisma/schema.prisma`, a
multi-file `prisma/schema/` folder, or a monorepo's `packages/shared/prisma`;
it stops with an error when the schema or the model is missing), maps the fields to the field system and writes
`config.tsx`, the list `page.tsx`, a detail component for the view dialog, a
REST client and its route handlers, plus the module's i18n messages. Create,
edit and view open in dialogs, with no extra routes. The route handlers require
`<name>.read` (GET) and `<name>.write` (POST, PATCH, DELETE); the command adds
both to `PERMISSIONS` in `src/rbac.ts` (run `pnpm db:seed` so the admin role
gets them); in an app without `requirePermission()` in `src/lib/auth.ts` it
stops before writing anything. It also adds the module to the menu; the menu entry and the
`CrudConfig` check the same codes. Missing arguments are asked interactively. Options: `-m, --model`,
`-p, --path` (default `src/app/admin/<name>`), `--no-prisma-schema`,
`--no-update-menu`, `-f, --force` (overwrite the module's messages block).

Messages, here and in `add admin` and `lint`, live in `messages/<locale>.json`
or, when `messages/pt-BR/` is a directory, one file per namespace:
`messages/<locale>/<namespace>.json` (a new module gets its own file; keys added
to an existing namespace are merged into its file).
`telamonjs g` is an alias of `generate`.

## Generate modules from definitions

```bash
telamonjs generate module [name...] [--dry-run] [--diff] [--check] [--force] [--cwd <dir>]
```

Generates, and regenerates, every layer of a CRUD module from one definition
file. Monorepo apps (`telamonjs create --monorepo`); single-package apps keep
`generate crud` above. Without a name it runs every definition; with names it
also refreshes the generated specs of their parents and children, which build
their rows. Walkthrough:
[Generate modules from definitions](https://telamonjs.com/docs/guides/generate-module);
a worked example with its output:
[`MODULE.md`](https://github.com/telamonjs/telamonjs/blob/main/packages/cli/src/commands/generate/MODULE.md).

| Option | Effect |
| --- | --- |
| `[name...]` | Modules to generate (default: every definition) |
| `--dry-run` | List what would be created, modified or refused; write nothing |
| `--diff` | Like `--dry-run`, and print a unified diff |
| `--check` | Write nothing; exit 1 when a generated file is stale or edited by hand (CI) |
| `--force` | Overwrite generated files edited by hand, and hand-written files in the way |
| `--cwd <dir>` | App root (default: the current directory) |

### What a run writes

| Layer | Files |
| --- | --- |
| Prisma | `packages/shared/prisma/schema/<name>.prisma`, or a marked block in a single `schema.prisma` |
| Domain | `packages/shared/src/domain/<name>.ts`: enum value lists, the wire type and limits, with no imports; the run adds `"./domain/*": "./dist/domain/*.js"` to the shared package's `exports` (or warns with the line) |
| API | `apps/api/src/modules/<name>/generated/`: class-validator DTOs, a controller guarded by `@Permissions`, a service base (search, sort, pagination, parent filters, parents checked on create and update, uniques answered with 409), `index.ts` and the integration spec; owned: `<name>.service.ts`, `<name>.module.ts`, `<name>.spec.ts` |
| Shared lines | `<name>.read` / `<name>.write` in `PERMISSIONS` (`rbac.ts`), the module in `AppModule`; each inserted at its sorted place |
| Web | `src/lib/api/<name>-client.ts`, `config.tsx` + owned `config.custom.tsx`, `page.tsx` (list with a toolbar select per filter, CRUD in dialogs), the menu entry, the messages |
| Detail hub | with `detail.tabs`: `[id]/page.tsx` (the view dialog's header and fetch, with Edit for writers, from the final config; below it the tabs, or with `detail.layout: 'rail'` a rail with icons), owned `[id]/tabs.ts` (each generated line with its `icon`), `_components/DataTab.tsx`, an owned stub per other tab, an "Open record" row action |
| Sub-resource | with `parent.tab`: a `<name>ConfigFor(parentId, name?)` factory in `config.tsx` (`name`: the parent's, the subtitle of the create dialog), `_components/<Name>Tab.tsx`, one line in the parent's `tabs.ts`; with several parents, one of each per parent, named after the field (`<name>ConfigFor<Field>`, `<Name>For<Field>Tab`) |
| Tests | once per app, owned: `apps/api/test/int-harness.ts` |

### The definition

`telamonjs/modules/<name>.ts` (the file name equals `name`), default-exporting
`defineModule({ … })` from `@telamonjs/cli/module`:

```ts
import { defineModule } from '@telamonjs/cli/module'

export default defineModule({
  name: 'tasks',                                   // kebab-case: route, folder, permission prefix, i18n namespace
  model: 'Task',                                   // PascalCase Prisma model
  label: { one: 'Task', other: 'Tasks' },          // in the source locale
  display: 'title',                                // names a row (default: the first text field)
  fields: {
    project: { type: 'ref', module: 'projects', label: 'Project' },
    title: { type: 'text', label: 'Title', maxLength: 200 },
    status: { type: 'enum', label: 'Status', values: { open: 'Open', done: 'Done' }, default: 'open' },
    dueOn: { type: 'date', label: 'Due', optional: true },
  },
  unique: [{ fields: ['project', 'title'], message: 'This project already has a task with this title' }],
  list: { columns: ['title', 'status', 'dueOn'], search: ['title'], sort: { by: 'dueOn', order: 'asc' }, filters: ['project', 'status'] },
  parent: { field: 'project', tab: { label: 'Tasks', order: 20 } },
})
```

Every field takes `label`, `optional` (default required), `description` (form
help), `placeholder` (the form input's placeholder, source-language text that
shows the format, e.g. `'00000-000'`; not on a `boolean`) and
`hidden: ['list' | 'form']`. `id`, `createdAt` and `updatedAt` are
reserved.

| `type` | Column | Keys | Example |
| --- | --- | --- | --- |
| `text` | `String`, trimmed; an optional empty value is `null` | `pattern` (checked after `transform`), `maxLength`, `transform: 'upper' \| 'lower'`, `default` | `{ type: 'text', label: 'Code', transform: 'upper', pattern: '^[A-Z]{2,4}$' }` |
| `date` | `DateTime @db.Date`, a `'YYYY-MM-DD'` string on the wire | `default` (`'YYYY-MM-DD'`) | `{ type: 'date', label: 'Due', optional: true }` |
| `datetime` | `DateTime @db.Timestamptz(3)`, an ISO 8601 string with an offset on the wire (answered in UTC); a date-time field in the form | none | `{ type: 'datetime', label: 'Starts at' }` |
| `boolean` | `Boolean` | `default` | `{ type: 'boolean', label: 'Active', default: true }` |
| `int` | `Int` (int4) | `min`, `max`, `default` | `{ type: 'int', label: 'People', min: 1, default: 1 }` |
| `decimal` | `Decimal @db.Decimal(14, 2)`, a number on the wire | `precision`, `scale`, `min`, `max`, `default` | `{ type: 'decimal', label: 'Area', precision: 10, scale: 3, min: 0 }` |
| `money` | `Int` of cents (up to 21,474,836.47), a number of cents on the wire; the form edits units in a `currency` field, the list and detail show the currency | `currency` (ISO 4217; default the app's, from `TelamonjsI18nProvider`), `min`, `max`, `default` (all in cents) | `{ type: 'money', label: 'Price', min: 0 }` |
| `coordinate` | `Decimal @db.Decimal(9, 6)`, ±90 / ±180 | `axis: 'lat' \| 'lng'` (required) | `{ type: 'coordinate', label: 'Latitude', axis: 'lat' }` |
| `enum` | `String` checked against `values` (a new value needs no migration). `multiple: true`: `String[]`, an array on the wire that is never null (`optional` allows it empty), a multiselect in the form, the labels joined in the list. `open`: the app creates other values, see [below](#open-enums) | `values` (value → label), `multiple`, `default` (an array when `multiple`), `open` | `{ type: 'enum', label: 'Tags', multiple: true, values: { a: 'A', b: 'B' } }` |
| `json` | `Json`, any JSON value (`unknown` on the wire); a textarea of JSON text in the form, not a list column unless `list.columns` names it | none | `{ type: 'json', label: 'Settings', optional: true }` |
| `ref` | `<field>Id` + the relation, `onDelete: Restrict`; the other side is inserted into a hand-written parent model. A ref to the module itself (a tree) is a named relation with its other side on the same model, and must be `optional` | `module`; a hand-written parent also `model`, `client`, `display` | `{ type: 'ref', module: 'projects', label: 'Project' }` |

A `json` field or a `multiple` enum cannot be the `display`, part of a `unique`,
an `index` or a `unique.where`,
or the list's `sort`: neither has an order.

On MySQL a `multiple` enum, a list column in `server.fields` and a `unique.where` are
refused before anything is written, since Prisma does not have them there, and a
`datetime` is a plain `DateTime`.

A preset can add field kinds (a named type built on one of these, with an extra
validator); a definition uses the kind's name as `type`.

| Key | Meaning |
| --- | --- |
| `label` | `{ one, other, new?, counter? }` in the source locale: the singular and plural (title, counter, dialogs). `new` is the create dialog's title and the text of the create button (`'New task'`), written out because its form varies by language (needs `@telamonjs/ui` >= 1.75.0); default `one`, and the library's "New" on the button. `counter: { one, other }` is the noun of the row counter when the title is not a plural (`'Catalog'`: `'item'`, `'items'`) |
| `display` | the field that names a row (dialog title, detail header, the selects of a ref to this module); default the first text field. An `enum` shows the label of its value, in the refs to this module too (needs `@telamonjs/ui` >= 1.74.0). A `date`, `datetime`, `money` or `decimal` is written in the app's language, there too. A required `ref` names the row with its parent's display (a join module) |
| `server` | `{ fields: [{ name, type, attributes? }] }`: Prisma columns only the server writes (a hash, a counter). In the model; omitted (`omit`) from every query of the service base, so absent from the API output; never in the DTOs, the form or the domain type. The owned service sets them in `beforeCreate` / `beforeUpdate` |
| `unique` | `{ fields, message, where? }[]`: fields or `server` columns, a `ref` expands to its column; a violation answers 409 with `message`. `where` (`{ status: 'active' }`, `null` for IS NULL) makes it a partial unique, which needs `previewFeatures = ["partialIndexes"]` in the schema's generator block (the run warns without it) |
| `index` | `[['status', 'createdAt']]`: non-unique `@@index`es of fields (a `ref` is its column), `server` columns, `createdAt` or `updatedAt` |
| `description` | text under the title in the header of the list page (source language, like labels). The header also has the title, the menu icon and, with create permission, the "New" button |
| `list` | `columns` (default: every field but `json` ones), `search` (text fields; default all), `sort` (default `createdAt desc`), `filters` (`ref`/`enum`/`boolean` fields: a query parameter and a control each, kept in the URL: a toolbar select, or see `status`; `date`/`datetime` fields and `createdAt`: a [date range](#date-ranges)), `toolbarFilters` (the ones of `filters` in sight, see [below](#filters-in-sight)), `extraFilters` (filters that are not a field, see [below](#filters-that-are-not-a-field)), `rowHref` (`true`: a row links to the detail page, see [The dialogs](#the-dialogs)), `status` (see [Status buttons](#status-buttons)), `empty` (`{ title, description?, icon? }`: the empty state; `title` and `description` are source-language text like labels, `icon` defaults to the module's icon, which the empty state shows even without `empty`) |
| `detail` | `{ tabs: [{ id, label, order }], layout?, defaultTab? }`: the hub; the tab with id `data` shows the fields, any other id gets an owned stub. `layout`: `'tabs'` (default: horizontal tabs, each with its icon) or `'rail'` (the sections on a vertical rail with icons, `AdminPortal`, opening on an "All sections" launcher). `defaultTab` (rail only): the section a URL without `?tab` opens instead, `'data'`, a declared tab or a sub-resource's; the launcher stays on the rail at `?tab=all` (`all` is reserved). Needs the `@telamonjs/ui` that accepts `defaultTab` with `allowNone` |
| `parent` | `{ field, tab?, standalone? }`, or an array of them (a join module listed in a tab of each parent): a sub-resource; `field` is a `ref` also in `list.filters`; `tab` adds it to the parent's hub (which needs `detail`); `standalone: false` (on any entry) drops its own page and menu entry |
| `permissions` | `{ read?, write?, extra? }`, default `<name>.read` / `<name>.write`. A code set here (for example the parent's, `orders.read`) replaces the default everywhere the module names it: controller, config, menu entry, parent tab, spec and catalog, where an overridden action adds no `<name>.*` line and a code already listed is not repeated. Changed after a run, the regeneration updates the existing catalog, tab and menu lines. `extra`, `[{ code, description }]`, lists codes the module's hand-written code uses (a custom endpoint, the writes of a `readOnly` module): each gets a catalog line and is never dropped as a stale default |
| `menu` | `{ icon?, group?, order?, entry? }`; `icon` is a name from the app's icon registry, also the icon of the dialog headers. Without `menu` the module still gets an entry (no icon, top level); `entry: false` writes none. An app whose menu is not `src/config/menu.ts` sets `menu: false` in `telamonjs.config.ts` instead, for every module |
| `color` | the icon color of the dialog headers, a `ColorPreset` of `@telamonjs/ui` (`'emerald'`); default the first parent's, else `'blue'` |
| `view` | `{ stats? }`: up to 4 fields shown as stat cards in the view dialog's header (`{ stats: ['total', 'dueDate'] }`); any field but `json`, `datetime` and a multiple `enum` |
| `form` | `{ sections?, tabs? }`: the create/edit form. `sections` (`[{ label, description?, icon?, column?, fields }]`) groups the fields under titled headings, in the order each section lists them; `label` and `description` are source-language text like labels, `icon` a Lucide name (`'MapPin'`), `column: 1 \| 2` puts neighbour sections side by side in a wide dialog (the left ones first; not with `tabs`). Every form field (one not hidden from the form) goes in exactly one section: a field missing from all of them is refused. `tabs: true` shows a tab per section in both dialogs (two or more sections; default: tabs only past 20 fields). Without `sections`, one "Details" section with every field. Not with `readOnly` |
| `insertOnly` | `true`: rows are created and read, never updated or deleted; no update or delete in the service base, controller (PATCH and DELETE answer 404: no route), REST client and list actions |
| `readOnly` | `true`: for rows only the server writes (an audit-like child). The API has `GET` list and `GET /:id` only (POST, PATCH and DELETE answer 404: no route), no DTOs, no create, update or delete in the service base or REST client, no `write` code in the permission catalog; the list has no "New" button, row mutations or form, only the view dialog. Works as a detail tab and as a child of a `parent`. The spec seeds rows through Prisma. Cannot be combined with `insertOnly` |
| `spec` | `{ body?, change?, together?, remove? }` for the generated spec: `body` (JS expression source of an object) is merged over the generated create body wherever the module's body is built, `change` replaces the PATCH body of its CRUD case, `together` lists groups of fields that only go together, `remove` is how a row goes after the suite when a plain delete through Prisma cannot take it (see [Integration specs](#integration-specs)) |
| `own` | generated files the app takes over, e.g. `['page.tsx']` or `['<name>.int.spec.ts']`: created once, never rewritten, ignored by `--check` |
| `meta` | preset keys; augment `ModuleMeta` to type them |

`telamonjs.config.ts` (optional, `defineConfig`): `modulesDir` (default
`telamonjs/modules`), `i18n.source` (the locale the labels are written in,
default `pt-BR`), `menu` (`false`: no module writes a menu entry, nor warns about
a missing `src/config/menu.ts`) and `presets`. Definitions are validated before anything is
planned; every error names the file and the key.

### Generated and owned files

Generated files start with a `@generated by telamonjs generate module` header
naming the definition (and the owned file to edit instead, when the layer has
one) and a hash of the content. They are rewritten on every run. A generated file edited by hand, or a
hand-written file where a generated one goes, stops the run before anything is
written (`refused`); move the change into a seam, or pass `--force`. Owned files
are created when missing and never touched again. The seams:

- **Service subclass** (`<name>.service.ts`): extends the generated
  `<Name>ServiceBase`; override its hooks `beforeCreate`, `beforeUpdate`,
  `beforeDelete`, `toOutput`, `scope` (conditions added to the `where` of
  every query), `listWhere` (conditions of the list only, from its query
  string), `findParent` (the lookup of a ref's parent: a list filter
  answers 404, a create or update 400), or any public method. A unique
  violation answers its 409 message with or without a driver adapter
  (`@prisma/adapter-pg`).
- **A rule that depends on who asks** ("only managers see this column", "each
  seller lists their own"): call `currentUser()` of `@telamonjs/auth/nest` inside
  `listWhere`, `scope` or `toOutput`. New apps register its
  `RequestUserInterceptor`; an older one adds it to `AppModule` once.
- **A query parameter of your own**: the list query is not whitelisted, so
  `GET /tasks?overdue=1` reaches `listWhere(query)`. Override it with the
  parameter typed (`query: TasksListQuery & { overdue?: string }`) and return
  the condition. To have the filter on screen too, declare it in
  `list.extraFilters`; by hand, a toolbar filter keyed `overdue` added in
  `config.custom.tsx` is sent as that parameter by the generated client.
- **`config.custom.tsx`**: `config.tsx` exports `customize(baseConfig)`; the
  owned `customize` receives the whole `CrudConfig` and returns it changed
  (columns, actions, a dialog's `headerConfig`, the view's `renderContent`).
- **Owned tabs and `tabs.ts`**: tab stubs are yours to fill; `tabs.ts` only
  receives inserted lines, so hand-written tabs registered the same way stay.
  To show a component of yours in a generated tab, change that line (same `id`)
  and its import: only the line's `permission` is still written.
  Each generated line carries an `icon` (Lucide name): `FileText` for `data`, a
  sub-resource's module icon (its `menu.icon`, else its parent's) for its tab;
  give a stub or a hand-written tab its own `icon`, and `color` for the rail.
  A `tabs.ts` created before icons gets its new lines without one and keeps
  type-checking.
- **Owned spec** (`<name>.spec.ts`): business-rule tests; the generated spec
  holds the contract.
- **`own`** in the definition, for a screen that outgrows the seams.

Run `generate module --check` in CI: it fails when a definition, a preset or the
CLI changed without a regeneration, or when a generated file was edited. A new
`ref` also changes its parent (the inverse relation in its model, its spec):
regenerate without names, or name the parent too.

Deleting a definition removes nothing from the app. Every run, `--check` included, names
what that definition left, by file: the files and the model with its `@generated` header, the other
side of its relations, its lines in `app.module.ts`, `rbac.ts` (only the codes nothing
else in the API uses), the menu and the parents' `tabs.ts`. It is a warning: the exit
code does not change. Messages and your own files beside the generated ones are not listed.

### Messages

The module's namespace (`title`, `one`, `new`, `description`, `counter`, `fields`, `descriptions`,
`placeholders`, `sections` (keyed by each section's first field), `options`, `statusGroups`, `empty`, `footer`, `tabs`, `tab`, or `tabFor.<field>` with several parents) is written to every locale in `apps/web/messages`, in
either layout: `messages/<locale>.json`, or one file per namespace
(`messages/<locale>/<name>.json`) when `messages/pt-BR/` is a directory. The
source locale follows the definition: a changed label is rewritten in place.
The other locales only receive missing keys, as copies of the source text that
`telamonjs lint` reports (`i18n-untranslated`) until translated. Keys of removed
fields are left alone. `counter` has an `=0` branch in the plural form
(`{count, plural, =0 {# tasks} one {# task} other {# tasks}}`): some locales read
0 as `one`.

### Integration specs

`generated/<name>.int.spec.ts` (Jest) covers CRUD, one 400 per validation rule,
the uniques' 409 messages, 401/403 per route, 404 for an unknown parent filter,
400 when deleting a row with children, pagination, search and sort (and, for a
sub-resource, the rows of one parent only, per parent). A unique on a `server`
column is an `it.todo` for the owned spec: the API never answers the column. It and the owned `<name>.spec.ts`
use `apps/api/test/int-harness.ts` (`startApi()` boots `AppModule` on a random
port and signs tokens for throwaway users; `describeIntegration` skips unless
`TEST_INTEGRATION=1`, so `pnpm test` stays unit-only). Against a migrated test
database: `TEST_INTEGRATION=1 pnpm --filter <api> test -- --runInBand int.spec`.

After the suite, every row it created is deleted through `api.prisma`, newest first, so a
service that refuses DELETE keeps nothing. A row the database refuses to delete (one
your code created points at it) does not stop the others: the suite fails at the end
with the module, the id and the constraint. So does an error of the harness's `close()`,
which removes the test users: a suite written by hand that leaves rows pointing at them
deletes those rows before `api.close()`, or the app keeps its previous `close()`. For a module
with rows the database keeps, say how they go in the definition:

```ts
spec: {
  remove: `api.prisma.$transaction([
    api.prisma.invoiceEvent.deleteMany({ where: { invoiceId: id } }),
    api.prisma.invoice.deleteMany({ where: { id } }),
  ])`,
},
```

`remove` is one expression, awaited, with `api`, `id` and `tokens` in scope (`tokens.writer`
holds the codes of every module the spec creates). Every spec that creates a row of the
module uses it: its own, its parents' and its children's. The module's own spec then does
not call DELETE as the writer, because the owned service decides the answer: that case and
"refuses to delete a row that has children" become one `it.todo` for `<name>.spec.ts`. So
set it as well for a service that refuses DELETE, whose generated case would fail. A preset
can still set `removers['invoices'] = async (id) => { ... }` in `spec.setup`; that entry
wins over `spec.remove`. With a client extended for
soft deletion, the rows are only marked and stay in the table; one that hides rows (a
tenant filter) deletes nothing and reports nothing. Return the client without the
extension as `prisma` in `int-harness.ts` to really delete them.

The bodies use random values (dates, decimals and coordinates vary per call, so
a unique holds for siblings). When a business rule needs specific values, give
them in the definition:

```ts
insertOnly: true,
spec: { body: '{ weekday: 3, endsOn: b.startsOn }', change: '{ notes: `n-${uniq()}` }' },
```

`body` runs where `api`, `b` (the generated body), `uniq()` and `parent(module)`
are in scope; `change` where `api`, `body` (the created body), `row` (the created
row) and `uniq()` are; both inside an async function (`await` works). An
`insertOnly` module's CRUD case asserts that PATCH and DELETE answer 404 and the
row survives. A `readOnly`
module's spec seeds its rows through Prisma (the same bodies, dates as `Date`s;
the module has no POST), tests list and read, and asserts that POST, PATCH and
DELETE answer 404; it has no validation, unique or update cases. A column only
the server fills (`server.fields`) or a preset column the body does not carry
goes in `spec.body`, and so does a text whose `pattern` the generator cannot sample
(the spec fails only if `spec.body` leaves it out). Refs that must match each
other (a product of the chosen operator) go in `spec.together:
[['operator', 'product']]`: the 409 case of a unique copies the whole group from
the first row. To own the whole file instead: `own: ['<name>.int.spec.ts']`.

### Status buttons

`list.status` draws one `enum` (or `boolean`) filter as buttons with a row count each, instead
of a select, and keeps the list state in the URL:

```ts
list: {
  filters: ['status', 'customer'],
  status: {
    field: 'status',
    groups: { 'in-progress': { label: 'In progress', values: ['draft', 'sent', 'opened'] } },
    default: 'in-progress',
    more: ['void'],
    tones: { 'in-progress': 'info', accepted: 'success' },
  },
},
```

The buttons are the groups, then the values in no group and not in `more`, then
"All" last. The list opens on `default` (a group id or a value; none: "All"). A
`more` value is listed in the Filters panel and shown as a removable chip while
active. `tones` (`neutral`, `info`, `success`, `warning`, `danger`, `purple`; a value
takes its group's) becomes one tone map in `config.tsx` (`statusTones`), read
in three places: the buttons' dots, the status column (a `StatusBadge` of the
value's tone) and the dialog header badge. A value without a tone is neutral in
the column and the header, and its button has no dot. `allLabel: 'All orders'`
replaces the "All" text of the last button (message `<name>.statusGroups.all`). The other `list.filters` go in the Filters panel (`useUrlFilters`):
each active one is a removable chip, but for the ones named in
[`toolbarFilters`](#filters-in-sight). Without `status` each filter stays a toolbar
select. Either way the page sets `urlSync` and the filters are query parameters,
so a reload or a pasted link keeps them.

A `boolean` works too (an `active` flag): its buttons are its two values, named
by `labels` and in the order it lists them, with no `groups` nor `more`; `default` and `tones` take `'true'` and
`'false'`:

```ts
list: {
  filters: ['active'],
  status: { field: 'active', labels: { true: 'Active', false: 'Inactive' }, default: 'true', tones: { true: 'success' } },
},
```

The API answers `?<field>=<group id or value>` (a group expands to `in`) and
`GET /<name>/<field>-counts`, a `groupBy` under the list's other conditions but
its own status filter; the page sums a group's values. The groups live in the
module's domain file (`<MODEL>_<FIELD>_GROUPS`), and the group labels in the
messages (`<name>.statusGroups.<id>`).

### Open enums

When the app creates values at runtime (a colors screen), `values` holds the ones it ships
with and `open` says who checks and lists the rest:

```ts
color: {
  type: 'enum',
  label: 'Color',
  values: { red: 'Red', blue: 'Blue' },
  open: {
    validator: { import: "import { IsColor } from '../../../common/is-color'", decorator: '@IsColor()' },
    options: { import: "import { colorOptions } from '@/components/colors'", loader: 'colorOptions' },
    // optional: other options in the list filter, e.g. the colors no longer offered
    filterOptions: { import: "import { everyColor } from '@/components/colors'", loader: 'everyColor' },
  },
},
```

- **`validator`** replaces the closed list in the DTO, which only checks that the value is
  text. It must accept the `values` too (the generated spec creates rows with the first
  one) and refuse a blank. With `multiple` it decorates the whole array: write
  `@IsColor({ each: true })`.
- **`loader`** is an expression, a function
  `(search: string, saved: string[]) => Promise<{ value, label }[]>`: filter by `search`,
  and return the `saved` values too when the list leaves them out, or the select cannot
  show their labels. `saved` is always a list: one value for a select, several with
  `multiple`, the selection of the list filter, or empty.
- **Filter**: an unknown value finds nothing (200) instead of answering 400.
- **Domain file**: the constant keeps the factory values, typed `readonly string[]`, and the
  field's type is `string`.
- **Labels** on the list, the dialogs and the titles are the messages
  `<name>.options.<field>.<value>`. The definition writes those of `values`; the app adds
  the others to the messages it gives `AppProviders`. Without one, the value itself shows
  (and a warning in development). Keep values to letters, digits, `_` and `-`, as in
  `values`: a dot splits the message key. In the Filters panel an
  open enum needs `@telamonjs/ui` >= 1.74.0.

Identical import lines are written once; do not import one name in two different lines. An
open enum cannot be `list.status.field`, whose buttons need every value.

### Date ranges

A `date` or `datetime` field in `list.filters`, or `createdAt`, is a date range:

```ts
list: { filters: ['status', 'dueOn', 'createdAt'] },
```

It is in the Filters panel (also without `status`), with shortcuts (today, yesterday, last
7 and 30 days, this month, last month), in the URL and a removable chip while active. The
API takes `?dueOnFrom=` and `?dueOnTo=` (`createdFrom` and `createdTo` for `createdAt`),
either one alone too, both inclusive, in the list and in the status counts: `YYYY-MM-DD` for
a `date`, an ISO 8601 instant with an offset for the others, whose days are the user's.
Anything else answers 400. A name another filter already uses is refused when the definition
loads. It needs `@telamonjs/ui` >= 1.62.0.

### Filters that are not a field

`list.extraFilters` adds a filter whose rule is not "this column equals that value":

```ts
list: {
  filters: ['status'],
  extraFilters: {
    expiring: { label: 'Expiring', type: 'boolean' },
    answeredDays: { label: 'Answered', options: { '7': 'Last 7 days', '30': 'Last 30 days' } },
  },
},
```

The key is the query parameter. Each one is in the Filters panel (also without
`status`, where the field filters stay toolbar selects), in the URL, and a removable
chip while active; a `boolean` offers Yes and No (`'true'`, `'false'`). The generated
service checks the value (400 outside the list) and applies no condition of its own: the
rule goes in `listWhere` of the owned service, for the list and the status counts alike:

```ts
protected async listWhere(query: QuotesListQuery): Promise<Prisma.QuoteWhereInput> {
  const days = Number(query.answeredDays)
  return {
    ...(query.expiring === 'true' && { dueOn: { lte: inSevenDays() } }),
    ...(days && { answeredAt: { gte: daysAgo(days) } }),
  }
}
```

Until `listWhere` reads a parameter, a request that sends it answers 501, so a filter
never looks applied while it does nothing; the generated spec requests every value. A
name that is a field, a ref's column, a server column, a reserved name or a parameter
of the list (`page`, `pageSize`, `search`, `sortBy`, `sortOrder`, `create`, `view`,
`edit`) is refused when the definition loads. A sub-resource's tab has no Filters panel,
so it does not show them.

### Filters in sight

`list.toolbarFilters` names the filters used all the time: a select each in the toolbar, after
the status buttons, instead of a control inside the Filters panel. The others go in the panel:

```ts
list: {
  filters: ['status', 'unit', 'channel', 'urgent', 'dueOn'],
  toolbarFilters: ['unit', 'urgent'], // channel and dueOn stay in the panel
  status: { field: 'status' },
},
```

It takes `ref`, `enum` and `boolean` (Yes and No) fields of `filters`, in the order the toolbar shows
them; a date range stays in the panel and `status.field` has its buttons. Moving a filter in or
out of the option changes nothing in its URL: same parameter, same links. The select shows its own
value, so it has no chip; "Clear filters" empties it with the chips, and the counts of the status buttons
follow it. When the window is too narrow the selects move into the panel. Works without `status` too: the
filters it leaves out go to the panel. A `ref` in sight loads its first 100 options when it opens and
searches among them; one with more rows than that is better in the panel, which searches on the
server. Needs `@telamonjs/ui` >= 1.77.0.

### Reordering rows

`list.reorder` lets the user set the order of the rows by dragging them (the
ListPage reordering of `@telamonjs/ui` >= 1.61.0, so the app needs that version),
never by typing a number:

```ts
fields: {
  pipeline: { type: 'ref', module: 'pipelines', label: 'Pipeline' },
  name: { type: 'text', label: 'Name' },
  position: { type: 'int', label: 'Order' },
},
list: { filters: ['pipeline'], reorder: { field: 'position', within: 'pipeline' } },
```

`field` is a required `int`, the stored position: the server writes it (0..n-1),
so it leaves the form and the create/update DTOs, stays in the wire type, and is
a list column only when `list.columns` names it. The list sorts by it unless
`list.sort` says otherwise. `within` (optional) is a required `ref` of
`list.filters`: the order lives inside each parent (the stages of one pipeline).

The API gets `PATCH /<name>/reorder` (the write permission, 204) with
`{ ids }`: the rows on screen of one group (the scope, and one parent with
`within`) in their new order, saved in one transaction. They take the places
they held and the rows a filter or a search hides keep theirs (the group is
renumbered from 0). An unknown id or rows of two parents answer 400. A new row
goes last of its group. The web client gets `reorder(ids)`, the config
`list.reorder` (with `permission`, `within` and `partial`), so a status filter
or a search leaves dragging on. On the list page dragging waits until the URL filters by the `within`
parent ("Filter by Pipeline to reorder"); the parent's detail tab drags at once.
Refused with `readOnly`, `insertOnly`, an optional field or a `unique` that
includes it. The spec checks a new order, the 400s and that a new row lands last.

### The list header

The generated list page has a header with the title, the definition's
`description`, the menu icon and, for a writable module, a "New" button (shown
with the create permission) that opens the create dialog. It is
`TabToolbar.AddButton`, the button of the library's own lists: a plus icon and
`label.new` (`list.createLabel` in `config.tsx`, which `config.custom.tsx` can
change), else "New". The toolbar's own button is turned off on that page, not in the
config, so a sub-resource tab keeps it. A `readOnly` module has no button.

An empty list shows the module's icon (`list.empty.icon`, else the menu icon or
the parent's) and, with `list.empty`, the module's own title and description
(`<name>.empty.*` messages); without it, the library's texts.

`list.footer: 'Amounts include taxes'` is a fixed note in the list's status bar,
after the row count (message `<name>.footer`), on the page and in a parent's tab.

### The dialogs

A row click opens the view dialog (`?view=<id>`), with edit and delete in its
footer when the row offers them. Every list has it, `readOnly` and `insertOnly`
ones too. A row shows one inline action at most: with `detail`, the arrow to the
hub ("Open record"), and view, edit and delete in the row's "..." menu
(`actionsConfig.display: { maxInline: 1 }`); without it, all of them in the menu
(`display: { mode: 'dropdown' }`). The menu trigger is focusable, so the view stays
reachable from the keyboard. `config.custom.tsx` can set `display: { mode: 'inline' }`
to bring the buttons back.

With `list.rowHref: true` (needs `detail`, and `@telamonjs/ui` >= 1.62.0) the row is a
link to the hub instead: a click or Enter opens it, Ctrl/Cmd + click a new tab. The arrow
goes away and the view dialog stays in the "..." menu.

The view, edit and create dialogs share one exported `header`: the menu icon (or
the first parent's, else `FileText`) in the definition's `color`, the `display`
field as the title (create: `label.new`, else `<name>.one`), the first text or
`ref` column after it as the subtitle (create: the `description`, else none; in the tab of a generated parent, that parent's name), the
`list.status` value as a badge in its tone (`badge.tones: statusTones`, the colors
of its button and column), and `view.stats` as stat cards in the view. With
`detail`, the view's header also offers "Open record". The view's body
(`RecordView`, and the hub's data tab) lists the record's fields, label above
value (`DetailCard` `layout='vertical'`), leaving out the empty ones (`hideEmpty`)
and those the header shows (display, subtitle, status, stats). The hub reads the
list's final config, `config.custom.tsx` included: its header is the view's
(`dialogs.view.headerConfig`, else `header`) drawn as one line by `DetailHeader`
(icon, title, the subtitle under it, the status and the stats as badges; at the
right the view header's own actions but "Open record", Edit, then maximize), its
record comes from `mutations.getForView` (else `getById`), and its Edit button
(for users with the write permission, icon-only below `sm`) opens the list's edit dialog on the page
(`CrudEditDialog`: form sections, `useTabs`, the edit header, `size`, `getForEdit`,
`update`) and refetches the record after saving. All of it is plain `dialogs.*`
config: customize it once in `config.custom.tsx` and the list and the hub follow.

### Presets

`presets` in `telamonjs.config.ts` takes `definePreset({ … })` objects that adapt
the output without forking the templates. Several presets apply in config order:
lists concatenate, `model.relation` and field kinds take the last answer, and
`model.unique`, `templates` and `sharedLines` chain (each preset gets the
previous result).

| Key | Effect |
| --- | --- |
| `reserved` | extra field names a definition may not use |
| `model.fields(mod)` | Prisma fields after `id` on every model (`{ name, type, attributes? }`), a relation included |
| `model.attributes(mod)` | block attributes (`@@index`, `@@unique`) before `@@map` |
| `model.docComments(mod)` | `///` lines above the model |
| `model.relation(field, mod)` | the `@relation(...)` of a ref (a composite key); `undefined` keeps the default |
| `model.unique(columns, mod)` | the columns of each `unique` of a definition, e.g. a tenant column first: feeds the `@@unique` and the 409 mapping |
| `model.inverse(mod)` | `{ model, name?, relationName? }[]`: the other side of a relation `model.fields` adds to a hand-written model, inserted into that model as `<name> <Model>[]` (`name` defaults to the module name in camelCase) |
| `parentWhere(field, mod)` | properties added to the `where` of the lookup of a ref's parent (`findParent`): the list filter (404), create and update (400) |
| `specParentWhere(field, mod)` | properties added to the `where` with which the generated spec picks a row of a hand-written parent, in spec scope, e.g. `tenantId: api.tenantId,` |
| `fieldKinds` | named field types on a base type, with an extra DTO validator |
| `fragments` | text at the fixed template slots (`MODULE_SLOTS`), a string or `(mod) => string \| undefined` |
| `files(mod)` | extra files per module (generated, or `owner: 'scaffold'`) |
| `sharedLines(mod, lines)` | the module's shared-file lines; drop `permissions`, `app-module.import` or `app-module.entry` to replace it |
| `templates` | a built-in template replaced by id (`MODULE_TEMPLATES`); the callback gets the built-in output through `render()` |
| `meta(meta, definition)` | checks a definition's `meta`; return a message to refuse it |
| `afterGenerate(ctx)` | runs after a run that wrote files (migrations, `prisma generate`), never with `--check`, `--dry-run` or `--diff` |

The service slots: `service.imports`, `service.createData` (properties of the
data of `create()`), `service.where` (properties of the `scope()` hook, added to
the `where` of list, read, update and delete), `service.listWhere` (statements in
`list()` with `where` in scope) and `service.hooks` (members of the base class).
The others: `controller.imports`, `controller.decorators`, `dto.imports`,
`dto.createFields`, `client.imports`, `client.fields`, `config.imports`,
`config.base`, `page.imports`, `page.props`, and `spec.imports`, `spec.setup`,
`spec.cases` (fixtures and tests of the generated spec).

A tenant preset with official options only: every generated model belongs to a
hand-written `Organization`, and `requireOrganization()` is the app's helper that
returns the caller's organization id.

```ts
import { defineConfig, definePreset } from '@telamonjs/cli/module'

const tenant = definePreset({
  name: 'tenant',
  reserved: ['organization', 'organizationId'],
  model: {
    fields: () => [
      { name: 'organization', type: 'Organization', attributes: '@relation(fields: [organizationId], references: [id], onDelete: Restrict)' },
      { name: 'organizationId', type: 'String' },
    ],
    attributes: () => ['@@index([organizationId])'],
    // inserts `<module> <Model>[]` into model Organization
    inverse: () => [{ model: 'Organization' }],
    // a unique holds per organization, and still answers the definition's 409 message
    unique: (columns) => ['organizationId', ...columns],
  },
  // a parent of another organization is not found; a hand-written parent has no organizationId
  parentWhere: (field) => (field.ref.generated ? 'organizationId: requireOrganization(),' : undefined),
  fragments: {
    'service.imports': "import { requireOrganization } from '../../../common/tenant'",
    'service.createData': 'organizationId: requireOrganization(),',
    // list, read, update and delete see the caller's organization only
    'service.where': 'organizationId: requireOrganization(),',
    // the generated spec's tokens carry an organization (claims are merged into the session)
    'spec.setup': `beforeAll(async () => {
  const claims = { organizationId: (await api.prisma.organization.findFirstOrThrow()).id }
  tokens.writer = await api.token(PERMISSIONS.all, claims)
  tokens.reader = await api.token([PERMISSIONS.read], claims)
})`,
  },
})

export default defineConfig({ presets: [tenant] })
```

`field.ref.meta` holds a generated parent's `meta`: with a `scope` key in
`ModuleMeta`, `parentWhere` can tell a tenant parent from a global one.

## Admin kit: add admin

```bash
telamonjs add admin audit [--tenant] [--subjects <names>] [--dry-run] [--cwd <dir>]
telamonjs add admin parameters
telamonjs add admin invitations
```

Adds a ready-made admin module to an app generated by `telamonjs create`, in
either layout (single app or monorepo):

- **`audit`**: an `AuditLog` Prisma model, the `audit.read` and `audit.export`
  permissions, a read-only `/admin/auditoria` list whose view dialog renders the
  changes with `AuditChangesViewer`, `GET /audit` (filters `entityType`, `entityId`,
  `userId`, `action`, `from`/`to`) plus `GET /audit/:id`, and an audited CSV export.
  In the monorepo it registers `createAuditInterceptor` as a global interceptor; in
  the single app the users and roles Route Handlers call `audit()` from
  `src/lib/audit.ts`. Reads and domain actions are recorded on purpose with
  `recordAudit()`; tenants, subjects and the append-only trigger are below.
- **`parameters`**: a `Parameter` Prisma model (typed text values: `STRING`,
  `NUMBER`, `BOOLEAN`, `JSON`), `parameters.read`/`parameters.write`, a CRUD API,
  a typed getter, an unauthenticated `GET /parameters/public?keys=a,b` for the
  parameters marked public, and a `/admin/parametros` page.
- **`invitations`** (PostgreSQL only, refused on MySQL): an `Invitation` Prisma model (only the token's sha256 is
  stored; links expire after 7 days and work once; one open invitation per email,
  at most 5 resends), `invitations.read`/`invitations.write`, a
  `/admin/convites` page to invite an email with roles, resend (new link) and
  revoke, and a public `/convite/<token>` page where the invitee picks a name
  and password: the user is created with the invited roles and signed in.
  Public routes: `GET /invitations/by-token/:token` and
  `POST /invitations/accept`. Mail goes through a port you implement:
  `sendMail()` in `src/lib/mail.ts` (single app) or the `MAIL_SENDER` provider
  of `apps/api/src/modules/mail` (monorepo); both only log to the console
  until you plug in a provider. When the email fails nothing is stored, and a
  resend leaves the previous link working. The accept link is built from
  `NEXTAUTH_URL`; the email's text is `convites.email` in the messages, in the
  app's default locale. The rules it follows, and when to write your own instead
  (tenants with scoped roles, more than one kind of account), are in the
  [docs](https://telamonjs.com/docs/packages/cli#invitations-the-rules-and-when-to-write-your-own).

Each run appends a marked block to `schema.prisma` (or writes its own file in a
multi-file schema folder), adds the codes to the catalog in `rbac.ts`, a menu
entry with its `permission` and the pt-BR/en/es messages, then copies the module
files. It is idempotent: a second run changes nothing, and a file that already
exists is kept. `--dry-run` lists what it would create or modify. It never
migrates: run `pnpm db:migrate --name add-audit` and `pnpm db:seed` (the seed
syncs the catalog and grants the new permissions to `admin`).

### Audit: tenants, explicit records, export, append-only

```bash
telamonjs add admin audit --tenant --subjects customerId,orderId
```

- **`--tenant`**: a `tenantId` column (indexed with `createdAt`) filled from your tenant
  resolver, and every audit query confined by it: the list, the entry and the export, so the
  `/admin/auditoria` pages only show the current tenant's rows. The run writes the one place to
  wire it, `auditTenantId()` in `src/lib/audit-tenant.ts` (single app) or
  `apps/api/src/modules/audit/audit.tenant.ts` (monorepo, also the interceptor's `tenant`
  option). Until you return your resolver there it throws: audit queries fail closed, and HTTP
  mutations are still written, without a tenant.
- **`--subjects <names>`**: one indexed `String?` column per name (with the tenant first under
  `--tenant`), so "everything that touched customer X" is one query: each is an exact filter of
  `GET /audit`, and `/admin/auditoria?customerId=X` opens the list filtered by it. Names are
  camelCase and cannot reuse an `AuditLog` column.
- **Explicit records**: reads of sensitive data and domain actions go through
  `createAuditRecorder` from `@telamonjs/data`, wired as `recordAudit()` in `src/lib/audit.ts`
  (single app) or `AuditService.record()` (monorepo; `AuditModule` is global, so any module
  injects `AuditService`). It takes an actor, an action, an entity type and id, and optional
  `metadata` (redacted, stored in the `metadata` column) and `subjects`. `READ` and `REVEAL` by
  the same user of the same record are written once per 10 minutes, looked up in the table so
  every instance shares the window. It rejects when the row cannot be written: await it before
  handing out what it audits.

  ```ts
  await recordAudit({ actor: currentUser, action: 'REVEAL', entityType: 'customers',
    entityId: id, metadata: { field: 'taxId' }, subjects: { customerId: id } })
  ```

- **Audited export**: `GET /audit/export` (permission `audit.export`) answers the list's filters
  as CSV, newest first, up to 10 000 rows, and records an `EXPORT` row with the filters and the
  row count before the file goes out: no record, no file. The admin page's export menu calls it.
  A cell a spreadsheet would run as a formula gets a leading `'`.
- **Append-only table** (Postgres 13+): the run writes `audit-log-immutable.sql` next to the
  schema (`prisma/`, or `packages/shared/prisma/`). Prisma cannot express a trigger, so add it to
  the migration that creates the table:

  ```bash
  pnpm db:migrate --name add-audit --create-only
  cat prisma/audit-log-immutable.sql >> prisma/migrations/<timestamp>_add-audit/migration.sql
  pnpm db:migrate
  ```

  UPDATE, DELETE and TRUNCATE on `audit_logs` are then refused. Retention has one explicit path,
  `SELECT audit_logs_purge(now() - interval '5 years')`, which deletes the older rows and records
  a `PURGE` row with the cutoff and the count. This stops the app, an ORM `deleteMany` or a stray
  script; the table owner can still drop the trigger, so give the app's database role only
  `INSERT` and `SELECT` on `audit_logs` when that matters. `db:push` cannot apply it (run the file
  with `psql` there). Other databases get no trigger, with a warning.

`--tenant` and `--subjects` apply to `audit` only, and to a fresh install: on an `AuditLog` that
already exists the model is kept and a warning names the columns to add by hand.

An app that was not generated from the templates (no `src/rbac.ts`, no `Role`
model) is refused. Adopt the runtime pieces there instead:
`createAuditInterceptor` and `@SkipAudit` (`@telamonjs/data/nest`), `computeDiff`
and `redactPayload` (`@telamonjs/data`), `AuditChangesViewer` and
`PermissionMatrix` (`@telamonjs/ui`).

## Lint admin modules

```bash
telamonjs lint [dir]     # default: src/app/admin when it exists, else .
```

Checks admin modules against the list/dialog/hub conventions, and the app's
messages for untranslated keys. `--json` prints
the report as JSON. Exits 1 on errors. The rules live in
[`rules.ts`](https://github.com/telamonjs/telamonjs/blob/main/packages/cli/src/commands/lint/rules.ts).

## Migrate deprecated imports

```bash
telamonjs migrate --dry-run          # report only
telamonjs migrate [--cwd <dir>]      # subpath-imports + query-params
telamonjs migrate --transform unwrap-asqueryfn
```

Rewrites the app's `@telamonjs/ui` imports: deprecated root names move to their
subpath (`LineChart` → `@telamonjs/ui/charts`; in a `'use client'` file
`createPaginatedResponse` goes to `@telamonjs/data`, never to the server entry, with a
note when the app does not depend on `@telamonjs/data` yet), and `PaginationParams` typing a
`queryFn` param becomes `ListQueryParams` when that is unambiguous. `unwrap-asqueryfn`
(opt-in) replaces `asQueryFn(fn)` with `fn`. The report lists the changed files and the
files that need a human; a second run changes nothing. Run the app's type-check
afterwards. What is deprecated and why:
[Deprecations](https://telamonjs.com/docs/reference/deprecations).

## Link a local TelamonJS checkout

```bash
telamonjs link [--ui <path>] [--package <dir...>] [--quiet]   # @telamonjs/* from the checkout
telamonjs unlink [--package <dir...>]               # back to the committed ranges
pnpm install                                        # neither command installs
```

`link` points every `@telamonjs/*` dependency (`dependencies` and `devDependencies`)
at the checkout's `packages/<name>`. In a workspace (`pnpm-workspace.yaml`, or
`workspaces` in the root `package.json`) it edits every package of it, the root
included; outside one, `apps/web/package.json` when it exists, else
`./package.json`. `--package` limits it to the listed directories (or
`package.json` paths). A `workspace:` dependency is left alone.

With pnpm, a package that has peer dependencies (`ui`, `auth`, `permissions`,
`queue`) becomes an injected `file:` dependency, so its copy resolves the app's
React/Next/Nest; the others (`cli`, `logger`) become a `link:`. Each package a
linked one declares as `workspace:^` (`@telamonjs/logger`, `@telamonjs/data`) gets a
`link:` in the workspace root's `pnpm.overrides`. With npm or yarn workspaces every
package becomes a `file:` and the override goes to the root's `overrides` (npm) or
`resolutions` (yarn, when a `yarn.lock` is present).

`unlink` restores, per package, the specifier committed at `HEAD`, else `^` plus the
latest published version (never the checkout's own version), and removes the
overrides and `dependenciesMeta` entries; a link/unlink round trip leaves the files
byte-identical. `--ui` defaults to `$TELAMONJS_UI`, else `../telamonjs/packages/ui`
next to the workspace root. Monorepo apps wrap both in `pnpm telamonjs:link` /
`pnpm telamonjs:unlink`, and their husky hooks unlink before each commit and
relink after it.

`link` warns, per package, when the checkout is older than the range the app pins
(for an entry that is already linked, the range committed at `HEAD`):
`local checkout ui@1.15.3 is behind the pinned ^1.18.0 — pull it`. Linking an
already linked app changes nothing; `--quiet` prints only warnings and errors, which
is what a hook that relinks after each commit wants. A single app with a pre-commit
`telamonjs unlink` relinks with:

```sh
# .husky/post-commit: relink when node_modules still holds the injected checkout
installed=$(cd -P node_modules/@telamonjs/ui 2>/dev/null && pwd -P)
case "$installed" in
  */.pnpm/@telamonjs+ui@file+*) telamonjs link --quiet ;;
esac
```

## Other commands

| Command | What it does |
| --- | --- |
| `telamonjs db dump [name]` | Dump the database into `database/dumps/` with a timestamp |
| `telamonjs db restore` | Restore a dump, picked interactively |
| `telamonjs analyze` | Check a project's TelamonJS setup (version, Prisma, NextAuth, Docker, scripts) and suggest fixes. `-v`, `--json` |
| `telamonjs stats` | Git repository statistics. `-v`, `--json`, `-p, --path <path>` |

Requires Node ≥ 22. The package manager is detected from the launcher
(`pnpm dlx`, `yarn dlx`) or the lockfile, with npm as the fallback.

**Full docs →** [the CLI page of the docs site](https://telamonjs.com/docs/packages/cli)
(MDX, readable on GitHub).
