# Changelog

## 1.36.0

### Minor Changes

- 1dd73e1: `generate module`: the two buttons of a boolean `list.status` follow the order of `labels` in the definition, `{ false: 'To pay', true: 'Paid' }` draws "To pay" first. A definition that already wrote `false` first gets its buttons swapped the next time it is generated; `default` does not change, and neither does anything for `true` first.
- a64a220: `generate module`: in the tab of a parent, the create dialog shows the name of that parent as its subtitle ("New task" / "Website redesign"), in place of the module's `description`. The tab reads the record the detail page has already loaded, with no request of its own, and the name is the parent's `display`: the label of an enum, a date in the app's language or the name a `ref` shows. Until the record arrives, and in the module's own list, the dialog is as before.

  The factory in `config.tsx` takes the name as an optional second argument, `tasksConfigFor(projectId, name)`. An app that owns that `config.tsx` adds the argument to its factory before generating the tab again.

- 3d2d011: `generate module`: `list.toolbarFilters: ['unit', 'urgent']` puts filters of `list.filters` in sight, a toolbar select each after the status buttons, and leaves the others in the Filters panel. The URL parameter does not change, the select has no chip, "Clear filters" empties it and the status counts follow it. It takes `ref`, `enum` and `boolean` fields and needs `@telamonjs/ui` 1.77.0 or later. Without it the page is generated as before.

  A `boolean` field is now accepted in `list.filters` without being the status: a Yes/No filter, `?<field>=true|false` in the API.

### Patch Changes

- fda8ef9: Two options for a form with `useTabs`, on `dialogs.create`, `dialogs.edit`, `CreateDialog`, `EditDialog`, `AdminForm`, `CreateForm` and `EditForm`:

  - `tabsVariant: 'underline'`: the tabs with a line under the active one, the look of `ContentTabs` and `AdminTabs`.
  - `tabsNavigation: false`: no Previous, Next and dots in the footer, only Cancel and the submit button. An error still opens its tab.

  `formTabsVariant` and `formTabsNavigation` on `DialogDefaultsProvider` set them for the whole app. Without them nothing changes.

- becf04e: `stats.position: 'chips'` in a `DialogHeaderConfig` shows the numbers of a dialog header as small badges under the subtitle ("Orders: 3"), wrapping, on a phone too. `headerStatsPosition='chips'` on `DialogDefaultsProvider` does it for every dialog of the app; a header's own `position` wins. The badges are the ones `DetailHeader` already shows.
- f08465f: `toolbarMenu` on `ListPage`: items of the app (`DropdownMenuItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`) in the "⋯" menu of the list's toolbar, after the list's own. With it the menu always shows, on a desktop and on a phone, with `enableExport` or not, and Export and Refresh are inside it. `ExportMenu` takes `itemsAfter`, the items below its formats.
- d6ba440: A month field. `MonthInput` takes a month and a year, typed (`MM/YYYY`) or chosen in a panel, by mouse or keyboard; the value is the string `YYYY-MM`, with `min`, `max` and `clearable`.

  The field type `'month'` uses it instead of the browser's `<input type="month">`, which is a plain text box in some of them. The value is the same `YYYY-MM`. New in it:

  - `minDate` and `maxDate`, read by the month (`'today'`, `{ field: 'start' }`). `AdminForm` refuses a month outside them and a text that is not a month, with or without a schema rule.
  - A record that brings a `Date` or a `YYYY-MM-DD` gives its month.

  `useFormat().month('2026-03')` writes it: `03/2026`, or `March 2026` with `'long'`.

- fba5c59: `toolbar.search.width: 'sm'`, a search field of 13rem on a desktop, on a list or in `<ListDefaultsProvider toolbar>`. A list whose `toolbar.search` leaves the width out keeps the one of the provider: `search` is merged field by field.
- 03af396: Options for the look of a list's toolbar, also in `<ListDefaultsProvider toolbar>`:

  - `toolbar.filterIcon: false`: no funnel on the `select` filters, before their label (`filterIcon` on `TabToolbar.FilterSelect` and `TabToolbar.FilterButtons`).
  - `toolbar.filterSeparators: false`: no thin line between the filters.
  - `showAll: 'start'` on a status filter: "All" is the first button. `true` keeps it last.

  `AuditChangesViewer` takes `emptyValue`, what `null` and an empty text read as.

  Fixes: the description of `EmptyState` is up to 24rem wide (it was 200 px, four lines for a sentence), and a value cut in a `SelectTrigger` starts at the left instead of being centred, and no longer shrinks the arrow.

- 6dd0a2a: The footer of the view dialog:

  - `footer: 'start' | 'end'` on an action of `actionsConfig.custom` puts it in the footer of the dialog too (`dialogs.view`, with `renderContent` or `portal`), at the left or at the right, with the `permission`, `visible`, `enabled`, `tooltip`, `confirmDialog` and progress of the row. The list and the record are read again when it succeeds. On a phone the buttons are 44 px high and go to another line when they do not fit.
  - `footerClose` on `dialogs.view` (also a prop of `ViewDialog` and `ViewPortalDialog`, and of `DialogDefaultsProvider` for the whole app) shows "Close" in the footer even with nothing to edit or delete: `true` always, `'desktop'` always but on a phone, which has the close button of the header. The default, `false`, is what it was.
  - `ViewDialog` takes `footerActions`, as `ViewPortalDialog` already did; `CrudViewDialog` takes `row`.

## 1.35.1

### Patch Changes

- 29e2d1c: **Read before updating:** `DateRangePicker` (also the `daterange` field and the `dateRange` filter of `useUrlFilters`) now takes two clicks to choose a period, as it always should have. Before, the first click applied a one-day period and closed the calendar. A test that clicks one day must click the last one too (the same day again, for one day). `DateRangePickerDialog` and `TabToolbar.DateRange` no longer call `onChange` when they close with nothing changed, or with the last day still missing, and no longer cut a period over `maxDays`: it cannot be chosen.

  One base to choose a period, in three places:

  - **`DateRangeCalendar`** (new): the calendar to embed in any panel, with shortcuts, limits and hours.
  - **`DateRangePicker`**: the same in a popover. New props: `minDate`, `maxDate`, `maxDays`, `confirm` ("Apply" and "Cancel"), `withTime`, `label`, `showPresetName`, `clearable`, `numberOfMonths`, `triggerClassName`. `presets` also takes names (`'today'`, `'last7Days'`, `'allTime'`) and functions of today. `value` also takes `YYYY-MM-DD` strings, and `onChange` receives the days as strings in a second argument, safe in any time zone.
  - **`useUrlFilters`**, `dateRange` filter: with `'allTime'` in `presets`, all time can be chosen over a `defaultValue` and stays in the URL. `defaultOnlyUnfiltered` applies the default only to who arrives with no other filter, so a link to a record or a search is not hidden by it. `minDate`, `maxDate` and `maxDays` limit the calendar. `dateRangeProps(param)` gives the props to show the filter as a button in the toolbar. Without these options a filter behaves as in 1.81.

  What looks different where they are already used:

  - It opens on the month of the period (before, always the current one). One month below 768 px, with the shortcuts on top: on a phone it no longer runs off the screen.
  - One day reads "03/02/2026" instead of "03/02/2026 - 03/02/2026", an open end reads "since …" or "until …", and in English the date is month first.
  - The X is a button of its own, named "Clear", outside the calendar button. The X does not show while the filter is on its default period.
  - The shortcuts follow the provider's time zone, and give whole days at local midnight ("Last 7 days" ended at the current hour, "This month" at 23:59:59.999).
  - The month buttons are named "Previous month" and "Next month" in the language of the app (they were in English), and so are "today" and "selected" in the name of a day.
  - `Slider` gives its `aria-label` to the handle, where screen readers look for it.

## 1.35.0

### Minor Changes

- ed37611: What `generate crud`, `generate module` and `add admin` write works on zod 3 and on zod 4, with no change in the generated code: its type check and its schemas now run on both. One route of `add admin parameters` was wrong on zod 4 and is fixed: a `PATCH` that names one field no longer puts the type and the visibility of the parameter back to their defaults (zod 4 fills the `.default()` of a `.partial()` schema). An app that already has the module and moves to zod 4 changes `src/app/api/parameters/[id]/route.ts` by hand, see the zod 4 guide.
- 5431dc9: A new app starts on zod 4 (single app and monorepo). It no longer declares `@hookform/resolvers`, which it never imported: `@telamonjs/ui` brings its own. An app that exists changes nothing: zod 3 stays supported, and the docs have a page about the move ([Moving an app to zod 4](https://telamonjs.com/docs/reference/zod-4)).

  The `telamonjs-crud` skill says to leave the `.default()`s of the create out of the schema of a `PATCH`.

### Patch Changes

- e611d12: `generate crud`: a `Float` or `Decimal` column gets a `float` field, with the `scale` of its `@db.Decimal(p, s)`. Before, it was a `number` field, which takes no decimal separator: `12.5` could not be typed. An optional text left empty is saved as `null`, where the form (and the route) refused it: a record with an optional password, which opens empty on edit, could not be saved. An empty optional password keeps the one the record has. Generated code is yours: in a module you already have, change these fields by hand.
- b2e93ff: `urlParam` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `CrudViewDialog` and `CrudEditDialog`: a dialog that your own page opens by the address (`?view=<id>`), outside a `ListPage`, names its query param, and the browser's Back asks before it closes the dialog with unsaved changes. Before, what was typed was lost without a question. It covers `useDialogDirty`, the section forms of the portal and the dialogs opened inside this one. The dialogs of a `ListPage` are as before.

## 1.34.0

### Minor Changes

- bf5b37b: `generate module` and `--check` name what a deleted definition left in the app, by file: its generated files, its Prisma model and the other side of its relations, and its lines in `app.module.ts`, the permission catalog, the menu and the parents' `tabs.ts`. A permission is named only when no other definition nor file of the API uses it.

  Nothing is removed and the exit code does not change. If you kept the generated files of a definition you deleted on purpose, take their two header lines out and they are no longer named.

- 4cad962: A sixth status tone, `'purple'`, wherever a `StatusTone` goes: badges, dots, notices, counts of the menu, tabs and toolbar buttons, `Progress` and cards, and the `tones` of a module definition. For a state that is none of the others, such as "in review".

  `STATUS_TONE_BADGE`, `STATUS_TONE_DOT` and `STATUS_TONE_CARD_COLOR` have it already. A map of your own over **every** tone needs one more line to compile. In a `Record<StatusTone, string>` of classes:

  ```ts
  purple: 'border-purple-200 bg-purple-100 text-purple-800 dark:border-purple-800 dark:bg-purple-900 dark:text-purple-100',
  ```

  (or `purple: STATUS_TONE_BADGE.purple`, `purple: STATUS_TONE_DOT.purple`). A map from your own values to a tone, such as `Record<OrderStatus, StatusTone>`, compiles as it is.

- d5cd3f4: `generate module`: `spec.remove` in a definition says how a row of the module is deleted after the generated specs, in every spec that creates one (its own, its parents' and its children's), instead of a `removers` entry written module by module in a preset. It is one expression with `api`, `id` and `tokens` in scope: `spec: { remove: 'api.prisma.invoice.deleteMany({ where: { id } })' }`.

  With it, the module's own spec no longer calls DELETE as the writer: the service decides what DELETE answers, so that case and "refuses to delete a row that has ..." become one `it.todo` for the owned `<name>.spec.ts`. Use it when your service refuses DELETE. An entry set in the `spec.setup` slot of a preset still works and wins over `spec.remove`. Definitions without it generate the same files.

### Patch Changes

- a989738: `<ListDefaultsProvider actionsHeader>` shows "Actions" over the actions column of every list, infinite and paginated, in the user's language. Without it nothing changes: only screen readers get the name of that column.
- 209e6ba: `boxed: true` on a `boolean` field shows a bordered row: label and description at the left, switch at the right, and a click anywhere on it toggles. `<DialogDefaultsProvider boxedSwitches>` does it in every form of the app; a field's own `boxed` wins. Without either nothing changes.

  Fixed on the way: the description of a `boolean` field is read by a screen reader and toggles the switch when clicked, and a `msg()` in it works in `WizardForm` and `ZustandForm`.

- ff811d1: Columns and phone cards:

  - `meta.align: 'left' | 'center' | 'right'` on a column aligns its header and its cells in `ListPage`, `DataTable`, `InfiniteList`, `VirtualDataTable` and `SubList` (`listFields`). `'right'` also gives the figures one width, and puts the sort arrow before the text.
  - `actionsConfig.display.mobileFullWidth` makes the action that `maxInlineMobile` keeps on the card as wide as the card. It can be set for the whole app in `ListDefaultsProvider`.

  **The default changes**: a value too long for a phone card (infinite list, `DataTable`, `SubList`) goes to more lines instead of being cut with an ellipsis. Cards with long texts are taller; to keep a text on one line, return `<div className='truncate'>` from the column's `cell`.

- e82bc1b: A question before saving, only for some values: `dialogs.edit.confirmSave: (values, item) => ({ title, description, confirmText }) | null` and `dialogs.create.confirmSave: values => ...`.

  It runs after the validation and before the request, with every submit button (`submitActions` too). Confirming saves; Cancel sends nothing and leaves the form as it was, with the focus back on the button. The question is a `ConfirmActionDialog`, so it follows the app's `confirmHeader`. `EditDialog` and `CreateDialog` have the same prop, and `AdminForm`, `EditForm` and `CreateForm` take `confirmSave: values => ...`. New types: `ConfirmSaveConfig` and `EditDialogConfig`.

- d53a5d1: **The default changes**: texts that were under 4.5:1 are now over it, in light and dark.

  - Grey text on an open, selected or hovered row, in a neutral `StatusBadge`, in the selection bar and on the idle side of Work / Configure is darker (`text-foreground/70`).
  - Error messages, the `*` of a required field and destructive menu items are `text-red-700 dark:text-red-400`, no longer `text-destructive`, which is a background color and could not be read on a dark one.
  - The confirm button is `bg-red-600` or `bg-green-700`, one step darker. A destructive `Button` gets darker under the pointer, not lighter.

  **What an app has to copy.** The color of a filled button is the app's own token. In your `globals.css`, light mode (`:root`):

  ```css
  --destructive: 0 72.2% 50.6%; /* was 0 84.2% 60.2%: "Delete" had 3.6:1 */
  --muted-foreground: 215.4 16.3% 44%; /* was 46.9%: 4.34:1 on --muted */
  ```

  With a light `--primary` (white text under 5:1), the button gets too light under the pointer: set the new `--primary-hover` to a darker one, in the same format. Without it the hover is as before.

  `@telamonjs/ui/styles` and new apps have the two values already.

- 3b792c0: `dialogs.create.renderContent: ({ close, created }) => <Flow />` puts content of the app in the create dialog, in place of the form: for a create that is a small flow of its own (find a person, then fill).

  The frame, the title or rich header, `urlParam`, `maximizable`, `permissions.create` and the question about unsaved changes (with `useDialogDirty` inside) are the library's. There is no footer, and neither `form` nor `mutations.create` is needed, so a `ReadOnlyCrudConfig` takes it too. `await created()` closes the dialog and refreshes the list, without a message; `close()` is Cancel. `CreateDialog` has the same prop. New type: `CreateDialogContentApi`.

  In types only: `dialogs.create.renderContent` had the signature of the view dialog, `(item) => ...`, and was never called.

- b304f93: The exported CSV can separate its fields with `;`, which opens in columns in an Excel whose decimal mark is the comma: `list.exportDelimiter: ';'` in one list, `<ListDefaultsProvider exportDelimiter=';'>` for every export menu, `delimiter` in `ExportMenu` and `exportToCSV`. The default is still `,`. Numbers are written with a point as before: give a column a `meta.exportFormat` for another text. New type `CsvDelimiter`.
- 8868acb: `useDialogDirty(dirty)`: a form of your own inside a library dialog (a section of `ViewPortalDialog`, `renderContent` of `ViewDialog`, a field of the create and edit dialogs) says that it holds unsaved changes, and the dialog asks "discard changes?" before they are lost: X, Esc, a click outside, "Close", "Edit", another section, previous and next, a link, Back, closing the tab.

  - The dialog asks while any of the components that call it is dirty. One that says `false`, or leaves the screen, clears only its own mark.
  - Pass `false` once saved. A `router.push` right after it does not ask.
  - `ViewDialog` has the same guard as the other dialogs now. Without `useDialogDirty` in its content nothing changes.
  - Outside a dialog it does nothing: there it is `useUnsavedChangesGuard({ page: true })`.

- d6e7c96: Two options for the look of a rich dialog header, which needed CSS of the app before:

  - `headerConfig.stats.position: 'below'` puts the stats on a line under the title, in `stats.columns` equal columns. Default: `'beside'`, as before.
  - `headerConfig.iconStyle: 'plain'` shows the icon in its color without the filled circle. Default: `'circle'`, as before.

  `<DialogDefaultsProvider headerStatsPosition='below' headerIconStyle='plain'>` sets them for the app.

  **The default changes** in one point: an icon given by name to a dialog header, a stat, a form section, an empty list, a `ListNotice` or a card is looked up in the app's `setIconResolver` first, as in the menus. Before, only Lucide's own names were found there, so the app's icons showed as a circle; a name in both is now the app's.

- be9f990: The `description` of a form field can be a function of the form's values: `description: values => (values.type === 'monthly' ? msg('orders.dueMonthly') : undefined)`. It follows what is typed, only that field renders again, and a screen reader reads the text of the moment. In `AdminForm` and every form over it, `WizardForm`, `BaseForm` and `ZustandForm`.

  Code of yours that reads `field.description` as a text now has to deal with the function.

- b8d1eec: The Save button of a form that is the page can sit in the page header: `formId='order-form' hideButtons` on `AdminForm`, `EditForm` or `CreateForm`, and `<Button type='submit' form='order-form' loading={save.isPending}>` in the `actions` of `AdminHeader` or `DetailHeader`. The recipe is in the form pattern of the docs.

  **The default changes**: `hideButtons` also hides Cancel and the submit button of a form with tabs, where it did nothing (`EditForm` has tabs by default). Previous and Next stay, and on a phone the bar goes away.

- cf23122: `generate module`: the detail page passes the error of its query to `DetailHeader`, so a record that failed to load says so instead of "Loading...". The generated page needs `@telamonjs/ui` >= 1.82.0: update the ui before you generate again.
- 684eb50: `generate module`: an error at the end of a generated spec is no longer hidden. When the test users of the suite cannot be deleted (a row your code wrote points at them), `close()` of `int-harness.ts` says so, after closing the app and the Prisma client, and the suite fails naming it beside the rows that stayed. Before, the users were left in the database in silence.

  `apps/api/test/int-harness.ts` is yours after the first run, so an app you already have keeps its `close()`: to get this, replace its body with the one of a new app. The specs change on the next `generate module`.

- 26cd720: `generate module`: the generated specs run with the `.env` copied from `.env.example`, whose `NEXTAUTH_SECRET` is empty. Before, every case failed with "AUTH_SECRET or NEXTAUTH_SECRET must be defined". In an app you already have, `apps/api/test/int-harness.ts` is yours: change `process.env.NEXTAUTH_SECRET ??=` to `||=`.
- 1560f14: `toolbar.showColumns`: a "Columns" button on infinite, embedded and reorderable lists, where the user hides columns, as the paginated table already had. A hidden column leaves the table, the cards of a phone and the exported file. In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ showColumns: true }}>`).

  - The choice is kept per table (`tableId`) while the app is open, in the same place as the paginated table's.
  - `enableHiding: false` keeps a column out of the chooser. The selection and the actions always show; `meta.exportOnly` columns are always exported.

- 70dada3: `ListPage` needs less around the create button and for lists that only read:

  - `list.onAdd` is what the create button does (toolbar and empty state) instead of opening `dialogs.create`: go to a page, open your own dialog. The button shows without `dialogs.create`; `permissions.create` still hides it.
  - `list.emptyAction` replaces the create button of a list with no rows (`null` for nothing there). With a search or filter active, "Clear search and filters" stays.
  - `ReadOnlyCrudConfig<T>` is the config of a list that only reads, without `form` and `mutations`. `ListPage` and `withScope` take it. `CrudConfig` still promises `mutations`, so code that reads `config.mutations.getForView` keeps compiling.
  - `ListPageProps` is exported.

- 04590d7: `list.statusBar` chooses what the bar under an infinite (or reorderable) list shows: `count: false` hides "100 of 129 items", `allLoaded: false` hides "All items loaded", and `separator: true` puts a line between the count and `footerContent` that goes away when `footerContent` wraps to a line of its own. For every list: `<ListDefaultsProvider statusBar={{ allLoaded: false, separator: true }}>`, field by field under the list's own. `InfiniteList` takes the same `statusBar`.
- eef34f7: Apps on MySQL:

  - The search of the users and roles lists works in new apps, and so does the one of `add admin audit`, `add admin parameters`, `generate crud` and `generate module`. The queries asked for `mode: 'insensitive'`, which the Prisma client of MySQL refuses at run time (`Unknown argument mode`) even when the types pass. They no longer do; the default collation of MySQL already ignores the case. **In an app on MySQL you already have**, remove `mode: 'insensitive'` from the `where` of `api/usuarios` and `api/roles` (or `modules/usuarios` and `modules/roles`), and run `generate module` again.
  - `add admin invitations` stops before writing any file: its model keeps the roles in a `String[]` column, which Prisma does not have on MySQL.
  - `generate module` stops the same way, naming the fields, for an enum with `multiple`, a list column in `server.fields` and a `unique.where`. A `datetime` is a plain `DateTime` there, without `@db.Timestamptz(3)`.

  On PostgreSQL nothing changes.

- f2be2b2: The rich text editor uploads images: with `onUploadImage: (file) => Promise<string>` (on `RichTextEditor`, `RichTextEditorLazy` and the `richtext` field) the toolbar button opens the files, and images can be pasted and dropped, several at once. The text stays free meanwhile, and a failure is told in a toast. `accept` and `maxSize` are the ones of `FileUpload`. A `blob:` address of an image passes the sanitizer.

  Its `ref` has `insertText` and `insertHtml`, for what the app inserts at the cursor.

  **The default changes**: the placeholder shows (it never did), in the language of the app when there is none; and the address of a link or image is asked in a small box, in the three languages, instead of `window.prompt`. The box also removes a link, completes `acme.com` to `https://acme.com` and refuses `javascript:`. With nothing selected the address becomes the text of the link.

- b2fd728: The row "⋯" menu can be read better:

  - `separatorBefore: true` on an action starts a group. The separator is never first, last or doubled when a row hides the actions around it.
  - `tooltip: { content, showWhenDisabled: true }` on a disabled action now shows its text under the label in the menu, and screen readers announce it: the arrow keys reach the item, which does nothing and leaves the menu open. A standard action without a `label` keeps its name ("Edit") above the reason. Before, the menu did not show it at all.
  - `tooltip` as a function of the row may return a message (`msg()`) or a `{ content, showWhenDisabled }`, not only a string: the reason can be the row's own.

  **The default changes**: the text of a row action no longer grows when the pointer is over it.

- a0fd9a9: New entry point `@telamonjs/ui/testing`, for the tests of an app: `submittedValues(config.form, typed)` answers what the form hands to `onSubmitValues` (`{ values }`), or the message of each field when it does not send (`{ errors }`). It runs the code of `AdminForm`'s own submit (conversions of the schema, fields hidden by `visibleWhen`, untouched switches, date limits) without a DOM and without Next.js.
- e315c88: `toolbar.filtersMenu`: on a phone, one "Filters" button holds every filter of a `ListPage`, the status buttons too, in a sheet that ends with "Clear" and "Show 42 results". In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ filtersMenu: true }}>`).

  - A choice applies at once, with one request: the number is the total of the list and follows it while the sheet is open. Closing the sheet without the button keeps what was chosen, the text still being typed in a filter included.
  - The active status, no longer in sight, shows as a chip under the bar and counts on the button.
  - On a desktop the status buttons stay in the row and the "Filters" panel gets the same two buttons.
  - A test that clicked `filter-button-<value>` on a phone opens the sheet first (`list-filters-trigger`); the option there is `list-filter-option-<key>-<value>`.

- a1bc8c0: `toolbar.search.width` sets how wide the search of a `ListPage` toolbar is on a desktop: `'md'` (as today), `'lg'`, or `'fill'` for all the free space of the row. In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ search: { width: 'lg' } }}>`). The search gives the extra width back before any button of the row moves into a menu.
- 3865422: The title of a page that is only a list can sit in the list's own row, with no `AdminHeader` above it: `list.toolbar.title`, with `icon` and `titleAddon` (the app's own `titleAddon` of `AdminHeaderDefaultsProvider` applies too). It is the `h1`, or an `h2` in an `embedded` list, and does not show in a section, where the tab names the list. A long title ends in an ellipsis before any other control collapses, and below `lg` it has a line of its own.

  `toolbarEnd` on `ListPage` puts a control of the app at the end of the row, after refresh, the "⋯" menu and the create button.

- 1ff331b: New apps, single and monorepo: the users API and the sign-in treat an email the same way.

  - The email is trimmed and put in lower case when a user is created or edited, and when someone signs in: `A@x.com` and `a@x.com` are one account.
  - Two requests that take the same email at the same time answer 409 with the message of the check, instead of a 500 in the single app and of the generic "Duplicate record" in the monorepo.

  Nothing changes in an app you already have: this code is yours. To adopt it, copy the new `api/usuarios` routes (or `modules/usuarios`) and the `authorize()` of `src/auth.ts` from a new app, and first put the stored emails in lower case, or whoever has capitals in theirs can no longer sign in. List the accounts that would collide, settle them by hand, then update the rest:

  ```sql
  SELECT lower(trim(email)), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
  UPDATE users SET email = lower(trim(email)) WHERE email <> lower(trim(email));
  ```

  On MySQL, whose default collation ignores capitals, compare with `BINARY email <> lower(trim(email))`.

## 1.33.2

### Patch Changes

- 9fd5cfb: **Read before updating:** if a page of yours has a `ListPage` with `urlSync` and its server puts something back in the address when a filter goes away (a redirect that adds a default period, for example), that no longer happens for the filters of `ListPage` itself (`urlFilters` and the toolbar filters listed there): the server is not asked on each change. There is no error to see, only a list that queries without the filter, which can be a heavy query. Move that default to the client (the `queryFn`, or the `defaultValue` of the filter), or to `useUrlFilters`, which still asks the server.

  Dialogs, filters, search, sort and page write the address without a navigation. With `dialogs.*.urlParam` and `urlSync`, the address changes at once and nothing is asked of the server; before, each change was a round trip of the Next router, and a link clicked while it was on its way was lost. The tab of `QueueTabbedDashboard` and closing the `HelpDrawer` do the same.

  - **What changes for a page of yours:** a Server Component that reads `view`, `edit`, `create`, a key of `urlFilters`, `search`, `sortBy`, `sortOrder`, `page` or `pageSize` from `searchParams` still gets them when the page loads, but is no longer rendered again on each change. Read them in a Client Component (`useSearchParams`, or the `queryFn` of the list), or call `router.refresh()` in an effect that depends on the param.
  - `useUrlSync`: `setParam`, `setParams`, `clearParam` and `clearAllParams` accept `{ shallow: true }` for the same. Without it they use the router, as before.
  - `useUrlFilters` accepts `shallow: true`. The default is still the router, for pages that read the filters on the server; set it when yours does not.
  - `useTabUrlSync` and `useUrlState` still use the router.
  - A link or a `router.push` to another page is no longer cancelled by a search that was still being typed, or by a dialog that closes with the same click.
  - Closing a dialog clears its param at once instead of 300 ms later: a test that waited for it can stop waiting.

- 0e65ebc: `useUrlFilters`: a `dateRange` filter takes `defaultValue`, a period by name (`'last30Days'`, or any other id of `presets`). The list never queries without a period, on the first render included, and clearing the dates goes back to the default. As with the default of an `'options'` filter, it shows as a chip and the address has no param while it is on. The days are computed when they are used, in the user's time zone.
- e782865: `DialogFrame` and `SplitDialogFrame` take `maximizable`: the button beside the close button that makes the dialog fill the screen and back, as in the view, create and edit dialogs. Off by default. What was typed stays, every opening starts in the normal size, and there is no button on a phone, not even with `forceDesktopMode`. The default header and a `DialogHeaderContent` leave the room for it; another `renderHeader` does it with `paddingRight: 'var(--dialog-nav, 0px)'`.
- ba72f7b: The phone drawer of the classic `AdminShell` is no longer see-through in an app that defines no sidebar colours, such as every app the CLI generated so far.

  - `@telamonjs/ui/tailwind-preset`: each `--sidebar-*` falls back to the variable of the theme (`--sidebar-background` to `--background`, `--sidebar-accent` to `--accent`, and so on). An app that sets them looks the same.
  - An app whose `tailwind.config` does not use the preset gets the drawer in `--background`. To have the hover and the active item of the menu too, add `presets: [telamonPreset]` (`import telamonPreset from '@telamonjs/ui/tailwind-preset'`).
  - New apps from the CLI use the preset.

- 6891027: Leaving a page with unsaved changes asks first, with the same "discard changes?" question that closing the dialog already had.

  - **The default changes for the create, edit and view-portal dialogs:** with something typed in them, a link or a `router.push` to another page, the browser's Back and Forward, a change of the tab under the dialog (`useTabUrlSync`) and closing or reloading the browser tab now ask. Staying leaves the address, the dialog and the text as they were. If you had your own `beforeunload` or link handler for this, remove it, or the user is asked twice.
  - `useUnsavedChangesGuard({ page: true })` does the same for a form that is the page. It is off by default. `params: ['tab']` names the query params that take the form off the screen; changes of the others never ask.
  - A successful save never asks, nor does a `router.push` in `onSuccess`. `AdminForm` now calls `onDirtyChange(false)` before `onSuccess` and when it leaves the screen, and after a save the next changes count from what was saved.
  - Keep `<AppProviders>` in the root layout: links and closing the tab are covered anywhere, but Back needs the guard to be there from the first load.

## 1.33.1

### Patch Changes

- 70997a4: A cleared number in a module of `telamonjs generate crud` is no longer saved as 0, nor a cleared date as 1970. The generated schemas used `z.coerce.number()` and `z.coerce.date()`, which read `null` (what the field emits when it is cleared) as zero, in the form and in the route handlers (create and PATCH). Now a required column refuses it and the form asks for the value, an optional one saves `null` (an empty text too), and a number, a `Date` or their text are accepted as before. The same fix is in the `NUMBER` value of `telamonjs add admin parameters`.

  A module already generated keeps its schemas. In its `config.tsx` and in its two route handlers (`route.ts` and `[id]/route.ts`), change:

  - `z.coerce.number()` to `z.preprocess((v) => (typeof v === 'string' ? (v.trim() ? Number(v) : null) : v), z.number())`
  - `z.coerce.date()` to `z.preprocess((v) => (typeof v === 'string' ? (v.trim() ? new Date(v) : null) : v), z.date())`

  A `.nullish()` or `.optional()` after it goes inside, after `z.number()` or `z.date()`. Leave the `z.coerce.number()` of `page` and `pageSize`. Rows saved before with 0 or 1970-01-01 by a cleared field are not corrected. The number and date columns of `generate module` were already right.

- a8e02ae: **A list with `list.reorder` now looks like every other list by default**: the compact header (`uppercaseHeaders` honoured), rows as high as the others', zebra, no frame, a narrow column for the handle, and the header still while the rows scroll. It has the status bar, with the count, `footerContent` and, for who can reorder, "Drag the rows to reorder them", or the reason when dragging is off (a filter, a search, `disabled: '...'`).

  - **On phones it is a table with handles**, not cards without them. `list.mobile: 'cards'` brings the cards back.
  - **`list.frame: true`** (or `<ListDefaultsProvider frame>`) keeps the previous look: the frame, the taller rows, cards on phones and no status bar.
  - **Its bulk actions work**: they appear over the rows when some are selected. Before, the list had the checkboxes and nowhere to run the actions.
  - Loading, empty and failed states are those of an infinite list. When a refetch fails, the rows stay on screen.
  - Lists without `reorder` do not change.

  `generate module` accepts `list.footer` together with `list.reorder`, now that the list has a status bar.

## 1.33.0

### Minor Changes

- 9341685: Generated apps have one place for passwords: `hashPassword()` and `verifyPassword()` in `src/password.ts` (`@<name>/shared/password` in the monorepo), used by the seed, the sign-in, the users module and the invitations, and `MIN_PASSWORD_LENGTH` in `src/lib/password-policy.ts`, read by the server and by the forms. An app changes the algorithm or the minimum in one line. Hashes already stored keep working.

  In a new app the users module now asks for at least 8 characters, as the invitations already did (it was 5). `telamonjs add admin invitations` adds the files to an app generated before them, with a warning that the rest of that app still hashes on its own.

- 0743cf3: `telamonjs add admin invitations`: the invitation email is written in the app's default locale, date included, instead of fixed English. Its text is `convites.email` in the messages (pt-BR, en and es) and its layout is one small file: `src/lib/invitation-email.ts`, or `modules/invitations/invitation.email.ts` in the monorepo's API, which compiles the web app's locale and messages in. An app that dropped a locale gets only the ones it has.
- 5008c64: `telamonjs add admin invitations`: the mail port gets the open transaction, `send(message, { tx })` of `MailSender` in the monorepo and `sendMail(message, { tx })` in the single app. An app that queues its email (an outbox table) writes the message through `tx`, so the invitation and its email are saved together. The console sender, and one that talks to a mail server, ignore it.
- 7aefc69: `telamonjs add admin invitations`: simultaneous requests answer 409 instead of a 500 or a duplicate. The `Invitation` model gains `pendingEmail`, a nullable unique that holds the email while the invitation is open, so the database allows one open invitation per email (an expired one gives its place to the next). Two accepts of one link, or an accept while the same email is created in Users, get the 409 "An account with this email already exists"; a resend or a revocation never overwrites an invitation accepted, revoked or resent meanwhile.

  An app that already has the module and wants this copies the column, its migration and the changed files by hand: the command never rewrites a file that exists.

- d042b1d: `telamonjs add admin invitations`: a resend checks the rules of the creation again, for whoever resends. Roles that grant more than they hold are a 403, an email that became a user in the meantime is a 409, and an invitation is resent at most 5 times (`MAX_RESENDS`, beside `INVITATION_TTL_DAYS`): after that, revoke it and invite again.

### Patch Changes

- 987283d: The docs of the generated invitations say which rules they follow, what to edit first (mail provider, text of the email, password) and when to write your own instead.
- 910bb93: `telamonjs add admin invitations`: a resend whose email fails keeps the previous link working and answers 502 with the same message as the creation (it used to replace the token first, so the old link died, the new one reached nobody and the caller got a 500). Both now send the email inside the transaction that stores the token.

## 1.32.2

### Patch Changes

- c3fb692: The app skill covers the calendar: moving events, dropping items from outside and the week view.

## 1.32.1

### Patch Changes

- 3b092b1: The command palette can search records on the server. `search: { load, minLength? }` on `CommandPalette`, or `commandPalette={{ search }}` on `AdminShell`: `load(query, signal)` returns items that show before the screens, in their groups and in the order received, while the screens stay filtered as before. The request waits 250 ms after the last key, the previous one is aborted, and a late answer is never shown; a line under the list says when it is searching or could not search, with the screens still usable. With `navigation.onSearch` the app's own search still replaces the palette.

  `description` on an item is a second, muted text. The palette now opens near the top of the screen instead of the center, so it stays in place when the number of items changes. A palette without `search` still needs no `QueryClientProvider`.

## 1.32.0

### Minor Changes

- f633582: `generate module`: `form.sections[].column: 1 | 2` puts sections of the form side by side in a wide dialog (needs the `column` of form sections in `@telamonjs/ui`). Its fields follow the width of the column, so these sections come without `grid`. Refused together with `form.tabs: true`. Nothing changes in modules that do not use it.

### Patch Changes

- 54da546: The create dialog can have more submit buttons: `dialogs.create.submitActions: [{ label, values, onSuccess, permission, keepOpen }]`, before the main one. `values` go over the form's before validation ("Publish"), `onSuccess` gets the created record ("Save and open"), `keepOpen` starts a new form with the default values ("Save and new"). One submit at a time, the spinner is on the pressed button, and Enter still uses the main one. `CreateDialog` takes `submitActions` too. New types: `DialogSubmitAction`, `CreateDialogConfig` (the type of `dialogs.create`).
- 2989ae4: A link opens the create dialog already filled: `dialogs.create.urlDefaults: ['type', 'client']` lets `?create=1&type=visit&client=7` fill those fields, and only those. The values are converted by the type of each field (an invalid one, or an option that does not exist, is ignored), win over `defaultValues`, and leave the address with `create` when the dialog closes. Without `urlDefaults` the address fills nothing.
- f2d86bd: A toolbar filter with `displayMode: 'select'` can load its options: `loadOptions: () => Promise<ToolbarFilterOption[]>`, for a filter by client or by unit without a hook in the page. They load when the select first opens, are cached, and show loading and error (with a retry) inside the menu. A value that came from the URL stays applied and reads as the "no filter" wording until its label arrives. More than 10 options get a search field over the loaded ones.

  `options` holds the fixed options that come first; `options: []` gives a plain "All". `TabToolbar.FilterSelect` takes `searchable`, `loading`, `error`, `onRetry` and `onOpenChange` for options you load yourself.

- c927fe3: Form sections side by side: `column: 1 | 2` on a section of `form.sections` puts them in two columns when the dialog or the page is wide enough (its own width, not the screen's), and in one column otherwise. The order on screen, of Tab and on a phone is always the one defined. A section without `column` keeps the full width where it is, and when `visibleWhen` empties a column the other takes the whole width. A form with columns does not switch to tabs by itself past 20 fields; with `useTabs: true` the columns are ignored, with a warning in development.
- ffd7859: A list shows its rows under headings: `list.groupBy: { key, label }` in a `CrudConfig`, `groupBy` in `InfiniteList`. A heading comes whenever `key` changes from one row to the next (by week, by client); `label` gets the key and the loaded rows of the group and answers a text, a `msg()` or a node. It works with infinite scroll, selection, `expand`, the fixed actions column and the mobile cards.

  The order comes from the server: the list neither sorts nor gathers the rows. The paginated table and a list with `reorder` ignore it, with a warning in development. New type: `RowGroupConfig`.

- e503b82: New apps no longer declare `@radix-ui/*` packages. No file of the template imports them, and `@telamonjs/ui` brings its own with open ranges: the exact versions left two copies of Radix as soon as a newer one was published, and a confirmation opened over another dialog lost the focus (typed text did not stick, the confirm button stayed disabled).

  An existing app does the same by hand, instead of raising the versions as the notes of 1.30.0 said: remove the `@radix-ui/*` packages it does not import from its `package.json`, then `pnpm install` and `pnpm dedupe`. `pnpm why @radix-ui/react-dismissable-layer -r` must show one version. Read the lockfile diff afterwards: in a monorepo where one app pins an older version of a package, `dedupe` can lower it in the others.

- 7521951: The view dialog walks the list: `dialogs.view.navigation: true` adds previous and next buttons beside the close button (and Alt+Up / Alt+Down), also in the portal view and on a phone. An infinite list loads its next page at the last loaded row, the URL follows with `replace` (Back leaves the dialog), and the portal keeps the open section and asks before leaving unsaved changes. Off by default. Standalone, `ViewDialog`, `ViewPortalDialog` and `CrudViewDialog` take `navigation={{ onPrevious, onNext, loading }}` (new type `ViewDialogNavigation`).

  `useDialogData` has a `keepPrevious` option and returns `dataId`, and drops the answer of an id that is no longer the one asked for (it could replace the current record). `useUnsavedChangesGuard` gives the focus back to where it was when its question closes.

## 1.31.0

### Minor Changes

- a8686b0: Dates and decimals in the screens `generate module` writes follow the app's language: the list column, the view dialog and its header, and the detail page. Dates were always dd/mm/yyyy, so an app in English showed March 8 as 08/03/2026; decimals followed the browser instead of the app. In pt-BR nothing changes (decimals: in a pt-BR browser), and the day never shifts with the time zone.

  Two values of the dialog header change too, to match what the list column shows: a money stat now has the app's locale and currency (it used the browser's locale, and no currency symbol unless the field had one), and a record named by a date shows that date formatted, not `2026-03-08`.

  Regenerate the modules to get it. The generated files need `@telamonjs/ui` 1.64.0 or later in the app.

- 6dbdc51: A record named by a date, a date-time, money or a decimal (`display` of a module definition) reads in the app's language wherever another module shows it as a parent: the list column, the dialog header and its stats, the view, the detail page and the options of the selects and filters. They showed the raw value: `Sat Mar 07 2026 16:00:00 GMT-0800` for March 8 (a day off west of Greenwich), cents for money. The titles of the module itself follow for a date-time, money and a decimal, as they already did for a date.

  A parent the app wrote by hand (`model`, `client` and `display` on the ref) stays as it is: the generator does not know the type of its field. Presets can read the format in `ref.displayFormat`.

  Regenerate the modules to get it. An app that types the label of an options loader as `string` gets `I18nText` there: resolve it with `useText()`.

- 7503ef0: A service can now ask who made the request. Register `RequestUserInterceptor` (from `@telamonjs/auth/nest`) as `APP_INTERCEPTOR`, before the other interceptors, and call:

  - `currentUser<TUser = AuthUser>()`: the `request.user` your guard set. It throws when the request has no user, or when there is no context (the interceptor is not registered, or the code runs outside a request): an `undefined` user in a `where` would list everything.
  - `optionalCurrentUser()`: the same, but `null` on a `@Public()` route or with an API key.
  - `runAsUser(user, fn)`: opens the context for a job, a script or a test.

  So a generated module can say "only managers see this column" in `toOutput`, or "each seller lists their own" in `listWhere` or `scope`, whose signatures did not change. New monorepo apps come with the interceptor registered; an existing app adds one line to `AppModule`. Do not cache such an answer across people.

  `rxjs`, which every Nest app has, is now an optional peer dependency of `@telamonjs/auth`: the `/nest` entry point imports it.

- e33e003: The integration spec of `generate module` leaves no rows behind. It deletes every row it created through Prisma, newest first; it used the DELETE route before and ignored the answer, so a service that refuses DELETE (a 409 of a business rule) or a foreign key left rows, and their parents, in the test database without a word.

  A row that cannot be deleted no longer stops the others, and the suite now fails at the end with its module, id and reason. That can turn a green suite red: rows your own code creates and that point at the spec's rows are named there. Say how to delete them in the `spec.setup` slot, where `removers` is now in scope: `removers['invoices'] = async (id) => { ... }`.

  If the app's Prisma client is extended for soft deletion, the rows are marked, not deleted: return the plain client as `prisma` in `apps/api/test/int-harness.ts` to really delete them.

  Regenerate the modules (`pnpm telamonjs generate module`) to get it.

### Patch Changes

- b102166: A new monorepo app starts with a versioned migration: the quick start (the final message of `create --monorepo`, the README, the guides) says `db:migrate --name init` instead of `db:push`. After `db:push` no migration was recorded, and the first `db:migrate` of a module reported drift and offered to reset the database. `db:push` stays for throwaway prototypes.

  `db:migrate`, in the monorepo and in the single app, now runs `prisma generate` first: Prisma 7's `migrate dev` no longer refreshes the client, so a new module failed `type-check` until `db:generate`.

  An existing app does not change. To get the second part, set `"prisma:migrate": "prisma generate && prisma migrate dev"` in `packages/shared/package.json` (a single app: `db:migrate`, in its `package.json`). An app that started with `db:push` needs a baseline first: see "First migration" in the `telamonjs-module` skill.

- 92b8a74: A link to a tab the person may not see (`/admin/orders/1?tab=payments`) no longer keeps that name in the address of a generated detail page: the page shows the first tab they may see (the launcher with `detail.layout: 'rail'`) and the address follows it, without a history entry. While the session loads the link stays as it came.

  The page now hands each tab's `permission` to `AdminTabs` / `AdminPortal` instead of filtering the tabs itself, so the check is the app's `PermissionsProvider` (every generated app mounts it in `LayoutProviders`). An app that removed the provider would show every tab: put it back before regenerating.

  Regenerate the modules to get it. It needs `@telamonjs/ui` 1.74.0 or later in the app.

## 1.30.0

### Minor Changes

- 568601f: `generate module`: with `label.new`, the create button of the list reads it ("New order") instead of "New", in the page header and in a parent's tab. `config.tsx` sets `list.createLabel`, which `config.custom.tsx` can change for both. The output changes for every definition that already has `label.new`, and needs `@telamonjs/ui` >= 1.75.0: update it, then regenerate. Definitions without `label.new` generate the same files.
- 5be2f82: `generate module`: `list.footer: '<text>'` is a fixed note in the list's status bar (message `<name>.footer`), on the list page and in a parent's tab. Not with `list.reorder`, whose list has no status bar.
- bac2e5d: `generate module`: `list.status.allLabel` is the text of the status button that shows every row (message `<name>.statusGroups.all`). Without it the button keeps the library's "All" and the output does not change.

### Patch Changes

- c574885: Dependency updates (Radix UI, TipTap, React Aria, Recharts, TanStack Virtual, DOMPurify), and the same versions in the app templates. An app that pins `@radix-ui/*` to exact versions should raise them to the ones in the template (for example `@radix-ui/react-dialog` 1.3.4): two copies of a Radix package do not share the stack of open layers. New monorepo apps start with `class-validator` 0.15.

## 1.29.0

### Minor Changes

- 57c23dd: Regenerate your modules after updating (`telamonjs generate module`). Output only changes for definitions the first item describes.

  - **Fix: an `enum` used as `display` shows its label, not the code**, in dialog titles, the detail header, the delete confirmation, the drag label, and wherever another module shows it through a `ref` (column, subtitle, stats, detail fields, select and filter options). Such a module needs `@telamonjs/ui` 1.74.0 or later. Check texts of your own that worked around the code, such as a title in `config.custom.tsx`.
  - **Fix: a generated tab pointed at your own component in `tabs.ts` keeps your import.** The run no longer adds the import of the generated component back, nor does `--check` ask for it. If you kept that unused import to satisfy `--check`, delete it.
  - **`telamonjs lint`: the rule `actions-icon-tooltip` is gone.** `actionsConfig.standard.view/edit/delete` may be `true`, or an object with only what you change: `DataTableActions` has a default icon, tooltip and delete confirmation. A `custom` action still needs an `icon` and a `tooltip` or `label` of its own. Remove the rule's name from any script that filters the report.
  - **Date range filters**: `list.filters` accepts `date` and `datetime` fields and `createdAt`. Each is a range of the Filters panel with shortcuts, sent as `<field>From` and `<field>To` (`createdFrom`, `createdTo`), both inclusive, in the list and in the status counts; a value that is not a date answers 400. They need `@telamonjs/ui` 1.62.0 or later. If you wrote such a filter by hand in `config.custom.tsx` and `listWhere`, you can delete it.
  - **Open enums**: `open: { validator, options, filterOptions? }` on an `enum` field, for values the app creates at runtime. `values` stay the factory ones; the app gives the DTO decorator and the options loader of the form and of the list filter, and adds the messages `<module>.options.<field>.<value>` of its own values (without one, the value itself shows). In the Filters panel it needs `@telamonjs/ui` 1.74.0 or later.

## 1.28.1

### Patch Changes

- d72dc14: The roles list of a new app opens each role in place to show the permissions it grants (`list.expand`). The `telamonjs-ui` and `telamonjs-module` skills explain when and how to use rows that open.

## 1.28.0

### Minor Changes

- 5e936e9: `generate module`: `list.extraFilters` declares filters that are not a field, such as `{ expiring: { label: 'Expiring', type: 'boolean' } }` or `{ answeredDays: { label: 'Answered', options: { '7': 'Last 7 days', '30': 'Last 30 days' } } }`. Each one is in the Filters panel, in the URL and a removable chip while active, and the list query of the API takes its parameter.

  The rule is yours: write it in `listWhere` of the owned service. The generated service answers 400 for a value outside the options and 501 for a filter `listWhere` does not read, so a filter never looks applied while it does nothing. A name that is already a field, a column or a list parameter is refused when the definition loads. Output of existing definitions does not change.

- 11ca037: `generate module`: a module can go without a menu entry. `menu: { entry: false }` in a definition skips that module, and `menu: false` in `telamonjs.config.ts` skips all of them, for an app whose menu is written by hand and has no `src/config/menu.ts`. Nothing is written and nothing is warned; `menu.icon` still heads the module's page and dialogs. An entry an earlier run wrote is not removed.
- ebef05e: `generate module`: `list.rowHref: true` makes a row of the list a link to the module's detail page, instead of opening the view dialog. The view stays in the row's "..." menu and the "Open record" arrow goes away. It needs `detail` and `@telamonjs/ui` 1.62.0 or later. Output of existing definitions does not change.

## 1.27.1

### Patch Changes

- a87e6f3: The scheduler example of a new monorepo app uses `upsertJobScheduler` with a retention, instead of a raw repeatable that kept every finished run in Redis.
- b4a2241: The `telamonjs-ui` skill of a new app says what a list, a dialog and a detail page already do on a phone, so an agent does not rebuild it.

## 1.27.0

### Minor Changes

- 8adb07a: `generate module` writes the `scale` of a `decimal` field on its form field, so the form reads a typed thousands separator according to the column. Needs `@telamonjs/ui` >= 1.71.0: update it, then regenerate.

## 1.26.0

### Minor Changes

- e85a570: `defineModule` takes `label.counter: { one, other }`: the noun of the list's row counter, for a module whose title is not the plural of its rows ("3 items" instead of "3 catalog").

### Patch Changes

- f38aa34: `generate module` writes the texts of a definition (labels, descriptions, placeholders, options) as messages that render as written: braces and `<` are escaped, where `Accepts {{...}}` used to produce an invalid message and the screen showed its key. Regenerate to fix an existing one. A text already escaped by hand (`'{'`) now shows its quotes: write it plain.

## 1.25.0

### Minor Changes

- 3242509: `telamonjs lint`'s `i18n-untranslated` no longer reports values that are meant to stay the same as the source locale: list them in `messages/identical.json`, per target locale or `"*"`, as exact `values` or `keys` globs. Values made only of acronyms (`IMEI`, `{count} RFID`) are skipped on their own.

## 1.24.0

### Minor Changes

- 7343287: `no-raw-link` no longer flags an `<a>` inside a markdown renderer's link override (`components={{ a: … }}`), and its message points text links to `<RecordLink>`.

## 1.23.2

### Patch Changes

- `generate module` `list.reorder`: the generated spec case "a subset takes the places it held" no longer fails on a module without `within`, where the group holds every row the suite made; it expects the rest of the group in place after the reordered rows. Regenerate.

## 1.23.1

### Patch Changes

- `generate module` `list.reorder`: the API takes the rows on screen of one group (they take the places they held, the rows a filter or a search hides keep theirs), and the generated list sets `partial: true`, so a list with a status filter on by default ("Active") can be dragged. Needs `@telamonjs/ui` 1.61.0 or later.
- `generate module <names>` also refreshes the generated specs of the named modules' parents and children, which build their rows: adding `list.reorder` to one module and regenerating only it left the other specs sending its position (a 400).

## 1.23.0

### Minor Changes

- `generate module`: `list.reorder: { field, within? }` makes a list reorderable by dragging. `field` is the module's required `int` position: the server writes it (out of the form and the create/update bodies), a new row goes last, and the list is ordered by it. `within` (a required `ref` in `list.filters`) keeps the order inside each parent. The API gets `PATCH /<name>/reorder { ids }` (the write permission; every row of the group, in one transaction, within the scope and the parent's visibility, else 400), the list page turns dragging on once the parent filter is set, and the parent's tab drags at once. The integration spec covers it. Needs `@telamonjs/ui` 1.60.0 or later in the app.

## 1.22.2

### Patch Changes

- `telamonjs lint`: `i18n-untranslated` no longer warns about a value with no words outside its `{arguments}`, such as an ICU number format (`{value, number, ::currency/BRL}`) or `{n}/{total}`, which reads the same in every locale.
- `generate module`: the `<module>Options` loaders take `(search?, id?)` since 1.22.1, so app code that passes one straight as a React Query `queryFn` (`queryFn: unitsOptions`) handed it the query context as `search` and got an empty list. The loader now uses `search` only when it is text, so that code works again; regenerate. If you already changed those calls to `queryFn: () => unitsOptions()`, keep them.

## 1.22.1

### Patch Changes

- `@telamonjs/cli` `generate module`: the select of a `ref` searches the parent list as the user types (it sends `search` to the parent's list) instead of offering only the first 100 parents, and a saved parent outside the returned page still shows its label (fetched with `getById`; parents written by the generator only). The Filters panel's ref filters search the same way. Regenerate to get it.

  `@telamonjs/ui` `FormField.loadField` is typed as what the select calls: `(search?, id?, dependsOn?) => Promise<IOption[]>`. A loader that ignores the arguments still fits.

## 1.22.0

### Minor Changes

- `generate module`: `list.status` accepts a boolean field (an `active` flag). `labels: { true: 'Active', false: 'Inactive' }` names its two buttons and the badge, `default` and `tones` take `'true'` and `'false'`. The list gets the status buttons with counts, the toned status column and the dialog header badge, as with an enum, with no schema change.

  Translations: when a definition text changes, the copies of the old text in the other locales (still untranslated) follow the new source text, so `i18n-untranslated` keeps flagging them. Translated values are never touched.

## 1.21.0

### Minor Changes

- d992f88: `generate module`: the unique index name follows Prisma's own cut (the columns part shortened, `_key` kept), so a long unique answers 409 with its message. The generated spec checks a value the pattern cannot sample after `spec.body`, compares a read-only row without its server columns, creates the child from its own body in the delete-with-children case, turns the filter case of an optional field set by `spec.body` into a todo, and takes `spec.together` (field groups copied together in the 409 case).

## 1.20.0

### Minor Changes

- 6d628a2: `generate module`: `permissions.extra: [{ code, description }]` declares codes the module's hand-written code uses, such as a custom endpoint or the writes of a `readOnly` module. Each gets a catalog line in `rbac.ts` and is never dropped as a stale default. Before this, a run removed a hand-added `<name>.write` from a read-only module.

## 1.19.2

### Patch Changes

- `generate module`: the 409 of a unique now matches a constraint name longer than 63 bytes. Postgres cuts identifiers at 63 bytes, so the generated service compares against the cut name. Regenerate to pick it up.

## 1.19.1

### Patch Changes

- 1248961: The app template's `AGENTS.md` and the `telamonjs-ui` skill allow `TabsList variant="pill"` for segment or filter tabs inside a page; sections of a record stay `ContentTabs`/`AdminTabs`.

## 1.19.0

### Minor Changes

- 479a290: `generate module`: `detail.defaultTab` opens a rail hub (`detail.layout: 'rail'`) on a section, e.g. `'data'`, instead of the "All sections" launcher, which stays on the rail at `?tab=all`. It must name a declared tab or a sub-resource's, is refused with `layout: 'tabs'` (the lowest-order tab already opens first) and next to a tab named `all`. The generated page passes it to `useTabUrlSync`, so an app using it needs the `@telamonjs/ui` minor released with this version.

## 1.18.0

### Minor Changes

- c968d73: `telamonjs lint` warns with `prefer-notify` when `toast`, `useToast` or `Toaster` is imported from `@telamonjs/ui`: that toast never shows under the `Sonner` toaster generated apps mount; use `notify`. The generated `AGENTS.md` shows `Sonner` in `LayoutProviders` and the `telamonjs-ui` skill names `notify` for notifications.

## 1.17.0

### Minor Changes

- 263ac25: `generate module`: detail tabs carry icons, and a detail hub can put its sections on a rail.

  - `detail.layout: 'rail'` (new, optional; default `'tabs'`) renders the hub's sections as a vertical rail with icons (`AdminPortal`) under the same one-line header. The page opens on an "All sections" launcher; `?tab=` picks a section, and only the open section is mounted. The definition is checked: `detail.layout` must be `'tabs'` or `'rail'`.
  - `DetailTab` in a new `[id]/tabs.ts` gains `icon?: string` (a Lucide name) and `color?` (the icon's color on the rail). Every line the generator adds carries an icon: `FileText` for the `data` tab, the child module's icon for a sub-resource tab (its `menu.icon`, else its parent's). The horizontal tabs show them too.
  - Existing apps need no migration: a `tabs.ts` created before icons gets its new lines without `icon`, and the regenerated page reads `icon`/`color` as optional, so it keeps type-checking.
  - `telamonjs lint` (`no-crud-pages`) accepts an `[id]/page.tsx` hub that renders `AdminPortal` as well as `AdminTabs`.

  The generated pages use only what `@telamonjs/ui` 1.29 already has (`AdminTabs` icons, `AdminPortal`, `useTabUrlSync({ allowNone })`): no ui upgrade is needed beyond the one `DetailHeader` already required.

## 1.16.2

### Patch Changes

- 30a2fcb: `generate module`: the detail hub's header is one compact line.

  - `[id]/page.tsx` draws the view header with `DetailHeader` instead of the dialog header: icon, title and subtitle, the status and the stats as badges instead of stat cards, and at the right, always in this order, the view header's own actions, Edit (for writers; icon-only below `sm`, labelled) and maximize.
  - `config.tsx` exports the view header's "Open record" action as `openRecord`; the detail page leaves that one out of its header and keeps any other actions `config.custom.tsx` gives the view header.

  Regenerated detail pages import `DetailHeader`, so they need the `@telamonjs/ui` release that adds it.

## 1.16.1

### Patch Changes

- b556405: `generate module`: the detail page follows `config.custom.tsx`.

  - `[id]/page.tsx` reads the list's final config (the one `customize()` returns): its header is `dialogs.view.headerConfig` (else the base `header`), its record comes from `mutations.getForView` (else the client's `getById`), and Edit opens `CrudEditDialog` with the config, so the edit dialog's sections, `useTabs`, header, size, `getForEdit` and `update` match the list's. A dialog customized once shows the same on the list and on the detail page. The data tab reads the same record query.
  - The detail header's Edit is the primary button, with the `Pencil` icon.
  - The data tab gets the padding of the other tab contents (`p-4 lg:p-6`) instead of touching the edges.
  - The view dialog's "Open record" button carries the `ArrowRight` icon of the row action; the template app's icon registry gains `ArrowRight` (an app scaffolded before this release resolves it to a circle until it adds `ArrowRight` to `src/lib/icons.ts`).

  Regenerated detail pages import `CrudEditDialog`, so they need the `@telamonjs/ui` release that adds it.

## 1.16.0

### Minor Changes

- 98be0ab: `generate module` output, cleaner by default (regenerate to get it):

  - Row actions: one inline action at most. A module with `detail` keeps the "Open record" arrow inline and moves view, edit and delete to the row's "..." menu; the view dialog's header offers "Open record" too. Without `detail`, every row action is in the menu. A row click still opens the view; `config.custom.tsx` can set `actionsConfig.display: { mode: 'inline' }` for the old buttons.
  - The view dialog's body and the hub's data tab show labels above values, and leave out empty fields and the fields the header already shows (display, subtitle, status, stats).
  - The detail hub's header is the dialogs' header (title, subtitle, status badge with `statusTones`, stats), with an Edit button for users with the write permission that opens the list's edit dialog on the page and refetches the record. `config.tsx` now exports `header`.
  - New definition key `label.new`: the create dialog's title (`'New order'`), written to every locale as `<name>.new`; without it the title stays `label.one`.
  - The generated `counter` message has an `=0` branch in the plural form (pt-BR read "0 item"); the app templates' counters too.

  The generated code needs `@telamonjs/ui` features of this release (`DetailCard` `layout`/`hideEmpty`, `telamonjs.common.openRecord`, `EditDialog` values without `id`): the template's ui pin is bumped by `pnpm version-packages`; an existing app upgrades `@telamonjs/ui` before regenerating.

- fd6c10e: `generate module` definitions take `form: { sections?, tabs? }`: titled sections
  (`[{ label, description?, icon?, fields }]`) that group the create/edit form, each field in exactly one
  section (a field missing from every section is refused), and `tabs: true` for a tab per section in both
  dialogs. Fields take `placeholder` (not on `boolean`), the input's placeholder. Section texts and
  placeholders are source-language text written to every locale like labels. Without `form.sections` the
  output is unchanged. Regenerate to pick it up; the section headings and icons need the `@telamonjs/ui`
  minor released with it (older versions compile but show no headings).

## 1.15.0

### Minor Changes

- 1b05c5b: `generate module` lists now look like the library's own lists: the header's create button is
  `TabToolbar.AddButton` (plus icon, "New"); the empty state shows the module's icon, and the new
  `list.empty: { title, description?, icon? }` gives it the module's own text (generated messages in every
  locale); `list.status` tones become one map in `config.tsx` (`statusTones`) that colors the buttons' dots,
  the status column (now a `StatusBadge`) and the dialog header badge alike, with untoned values neutral.
  Regenerate to pick it up; the generated code needs the `@telamonjs/ui` minor released with it.

## 1.14.1

### Patch Changes

- 71d01d2: Monorepo template: `apps/api/nest-cli.json` sets `"deleteOutDir": true`, so `pnpm build` and `pnpm dev:api` never share an incremental `dist` (mixing them could load two copies of a shared module with state). Existing apps can flip the same flag.

## 1.14.0

### Minor Changes

- e21f8f8: `generate module`: every generated list now opens a view dialog on a row click (and from an eye button), `readOnly` and `insertOnly` modules included, showing the record's fields read-only with edit and delete in its footer when the row allows them. The view, edit and create dialogs share a rich `headerConfig` built from the definition: the menu icon (or the parent's), the record's display field and a second column, the `list.status` value as a badge toned like its button. Two new optional definition keys: `color` (the header icon color, a ui `ColorPreset`) and `view: { stats }` (up to 4 fields as stat cards in the view header). Everything stays overridable in `config.custom.tsx`. Regenerate to pick it up.

## 1.13.2

### Patch Changes

- 9892511: `generate module`: `permissions: { read?, write? }` set (or changed) after a module was first generated now reaches every generated place. The regeneration drops the module's default `<name>.read` / `<name>.write` codes that no module uses any more from the permission catalog, and updates the permission of the existing parent tab and menu lines. `--check` reports the old lines until then.

  `generate module` writes only ASCII punctuation into the app: the inverse marker of a Prisma model now reads `// telamonjs:inverse: one line per relation ...`. A model generated by an earlier version, or one whose marker note was edited by hand, keeps its note as it is and is not reported by `--check`.

## 1.13.1

### Patch Changes

- 24d0541: The `telamonjs-module` skill shipped with monorepo apps covers the first versioned migration of an app bootstrapped with `db:push`, and writing a server-recorded child row in the same Prisma call as the parent change.

## 1.13.0

### Minor Changes

- 00ae2b5: `generate module`: read-only modules, status buttons and a list header.

  - `readOnly: true` for rows only the server writes: the API has `GET` list and `GET /:id` only (POST, PATCH and DELETE answer 404), with no DTOs, no `write` permission code and no create, edit or delete in the web (no "New" button, form, dialogs or row mutations). It works as a list, a detail tab and a child of a `parent`; the generated spec seeds rows through Prisma. Combining it with `insertOnly` is refused.
  - `list.status` draws an enum filter as buttons with a row count each: groups of values, a default group, "All" last, rare values in the Filters panel. The other filters go in the Filters panel as removable chips. The API gets `GET /<name>/<field>-counts` and expands a group id in `?<field>=`.
  - Every generated list page keeps its filters in the URL (`urlSync` + `urlFilters`).
  - The list page has a header with the title, the new `description`, the menu icon and the "New" button.

## 1.12.1

### Patch Changes

- d5042f6: `add admin audit` in a monorepo no longer adds a second `APP_INTERCEPTOR` to an `AppModule` that already imports it.

## 1.12.0

### Minor Changes

- 9c06f98: `add admin audit` for multi-tenant apps. `--tenant` adds a `tenantId` column filled from the app's tenant resolver (one `auditTenantId()` to wire) and confines every audit query by it: list, entry, export and the admin pages. `--subjects a,b` adds indexed subject columns that filter the list (`/admin/auditoria?a=X`). Every install now gets explicit records for reads and domain actions (`recordAudit()` in the single app, `AuditService.record()` in the monorepo, with a `metadata` column and a 10-minute read dedup looked up in the table), an audited CSV export (`GET /audit/export`, permission `audit.export`, recorded before the file goes out) and, on Postgres, `audit-log-immutable.sql`: a trigger refusing UPDATE, DELETE and TRUNCATE on `audit_logs` and an explicit `audit_logs_purge(cutoff)` retention path, for the app to append to its migration. Apps that already have the audit module are left unchanged.

## 1.11.0

### Minor Changes

- 1075f63: `generate module`: options for the generated integration spec and insert-only modules.

  - `spec: { body?, change? }` in a definition: JS expression source. `body`, an object, is merged over the generated create body wherever the module's body is built (its own spec and the specs that create it as a parent or child); `change` replaces the PATCH body of its CRUD case.
  - `insertOnly: true` in a definition: no update or delete in the service base, controller, REST client and web config. PATCH and DELETE answer 404 (no route); the spec asserts it and that the row survives, and removes the module's rows through Prisma after the suite.
  - `specParentWhere(field, mod)` preset hook: properties added to the `where` with which the spec picks a row of a hand-written parent (e.g. `tenantId: api.tenantId,`). Presets compose.
  - The spec's sample dates, decimals and coordinates vary per call, so a unique with them holds when a case adds a sibling. A regenerated spec changes accordingly.
  - `own` also takes API files over, the generated spec included: `own: ['<name>.int.spec.ts']`.
  - The warning that a hand-written model needs the other side of a relation is printed only when no schema file (nested folders included) nor shared-line target has that line.

- 47b63e3: `generate module` takes more field types: `datetime` (`DateTime @db.Timestamptz(3)`, an ISO 8601 string with an offset on the wire, a date-time field in the form), `money` (integer cents in an `Int`, edited as currency in units, shown in the field's `currency` or the app's), `json` (`Json`, `unknown` on the wire, edited as JSON text, no list column by default) and `enum` with `multiple: true` (`String[]`, a multiselect, the labels joined in the list, filtered with `has`). `int`, `decimal` and `money` take `min` and `max`: DTO `@Min`/`@Max`, the form's schema, the domain limits and integration spec values inside the range. A `json` field or a multiple enum cannot be the `display`, part of a `unique` or the list's sort. Preset field kinds can build on `money`, `datetime` and `json` and set `min`, `max` and `currency`.
- 77e206b: `generate module` definitions cover richer models without preset workarounds:

  - `server: { fields }`: Prisma columns only the server writes. They are in the model, omitted (`omit`) from every query of the service base, and absent from the DTOs, the form, the domain type and the API output; the owned service sets them in `beforeCreate` / `beforeUpdate`.
  - `index`: non-unique `@@index`es of fields, server columns or timestamps.
  - `unique[].where`: a partial unique (`@@unique([...], where: { status: "active" })`), which needs Prisma's `partialIndexes` preview feature; the run warns when the schema does not enable it. `unique` also accepts server columns.
  - A `ref` to the module itself (a tree): a named, optional relation with its other side on the same model; an update cannot make a row its own parent.
  - `parent` takes an array: a join module is a tab on each parent's detail page (`<name>ConfigFor<Field>`, `<Name>For<Field>Tab`, `tabFor.<field>` messages). The single-object form is unchanged.
  - `display` can name a required `ref`: dialog titles, the detail header and the selects of a ref to the module show the parent's display.
  - The service base has a `listWhere(query)` hook, ANDed with `scope()` and the filters, for a list query parameter of the app's own.

  The normalized module presets read gains `server`, `index`, `parents` and `unique[].where`; `ResolvedRef` gains `displayField`.

## 1.10.0

### Minor Changes

- 6149b0f: `generate module`: a preset can scope a multi-tenant app with official options, without replacing templates.

  - `service.where` slot: properties of the new `scope()` hook of the generated service, ANDed into the `where` of list, read, update and delete.
  - `model.unique(columns, mod)`: rewrites the columns of every unique (e.g. a tenant column first); the `@@unique` and the 409 mapping follow.
  - `parentWhere(field, mod)`: properties added to the lookup of a ref's parent, now the protected `findParent()` hook. Create and update check every ref's parent (400 when the caller cannot see it), and a list filter answers 404 as before. `field.ref.meta` holds a generated parent's `meta`.
  - `model.inverse(mod)`: the other side of a relation a preset adds to a hand-written model, inserted into that model. A ref to a hand-written parent takes the same path: its inverse line is inserted instead of reported.
  - Unique violations answer their 409 message through `@prisma/adapter-pg`, which reports the constraint name instead of `meta.target`.
  - The integration harness of a new app loads `.env` with dotenv (Jest does not see `process.loadEnvFile()`), imports `PrismaService` inside `startApi()` and disconnects the client in `close()`, so Jest exits. The harness is owned: an existing app applies the same three changes by hand.

### Patch Changes

- d4c798d: Generated apps merge `messages/<locale>.json` into the library messages with `mergeTelamonjsMessages`, so the app's JSON can replace a single `telamonjs.*` text.

## 1.9.1

### Patch Changes

- 4f5086b: Fix: the monorepo template's husky hooks failed every commit of an app with nothing linked, because husky runs them with `sh -e` and a `grep` that finds nothing exits 1. Apps created with an earlier version can apply the same change: `|| true` at the end of the `linked=$(...)` line of `.husky/pre-commit` and of the `installed=$(...)` line of `.husky/post-commit`.

## 1.9.0

### Minor Changes

- 7388917: New entry point `@telamonjs/cli/module`: the types of a module definition file (`defineModule`, `defineConfig`, `definePreset`, and `ModuleMeta`, augmentable for preset keys), read by `telamonjs generate module`. This adds the package's first `exports` map: the bins are unchanged, but deep `@telamonjs/cli/dist/*` imports are no longer reachable.
- 7388917: Add `telamonjs generate module [name...]`: generate, and regenerate, whole CRUD modules of a monorepo app from one declarative definition each (`telamonjs/modules/<name>.ts`, typed with `defineModule` from `@telamonjs/cli/module`). Field types: `text`, `date`, `boolean`, `int`, `decimal`, `coordinate`, `enum` and `ref`, plus uniques, list columns, search, sort and filters, a detail page with tabs, sub-resources, permissions, menu and `meta`. Definitions are validated up front, with errors naming the file and the key.

  - **What a run writes.** The Prisma model; a client-safe domain file with no imports (`packages/shared/src/domain/<name>.ts`: enum value lists, wire type, limits), exposed through the shared package's `./domain/*` export, which the run adds to an existing app (new monorepos ship it, with a test that fails when a domain file imports anything); the NestJS module (class-validator DTOs, a controller guarded by `@Permissions`, a generated service base with search, sort, pagination, parent filters and uniques answered with 409); the permission codes and the `AppModule` import; the web REST client, `config.tsx`, the list page with a select per filter, the menu entry and the messages of every locale, in either messages layout.
  - **Detail hub and sub-resources.** `detail.tabs` adds `/admin/<name>/<id>` (`[id]/page.tsx` with `ShellPage`, `AdminHeader`, `AdminTabs` and `useTabUrlSync`), a `[id]/tabs.ts` registry, a data tab and an "open" row action. A sub-resource (`parent: { field, tab }`) gets a `<name>ConfigFor(parentId)` factory and an embedded list tab registered with one line in the parent's `tabs.ts`, gated by its read permission.
  - **Generated and owned files.** Generated files carry a hashed `@generated` header and are rewritten on every run; a hand edit stops the run unless `--force`. Owned files are created once and never touched again: the service subclass (hooks `beforeCreate`, `beforeUpdate`, `beforeDelete`, `toOutput`, `assertParentVisible`), `config.custom.tsx` (`customize()`), `tabs.ts` and tab stubs, the business spec. `--dry-run` and `--diff` preview a run; `--check` fails CI on stale or hand-edited output.
  - **Integration specs.** Each module gets a generated Jest spec (`generated/<name>.int.spec.ts`: CRUD, validation, uniques, permissions, parent filters, children, list), an owned `<name>.spec.ts` and, once per app, an owned `apps/api/test/int-harness.ts`. They run only with `TEST_INTEGRATION=1`.
  - **Presets.** `definePreset` in `telamonjs.config.ts` adapts the output to an app without forking: extra model fields, attributes and doc comments, custom ref relations, field kinds, text at the fixed template slots (`MODULE_SLOTS`, including `spec.setup` and `spec.cases`), extra files and shared-file lines per module, templates replaced by id (`MODULE_TEMPLATES`), `meta` validation and `afterGenerate` steps.

  `telamonjs lint`: `no-crud-pages` now accepts an `[id]/page.tsx` that is a detail hub (renders `AdminTabs`, calls `useTabUrlSync`, and has no form: no `<form>`, no `*Form` component, no `react-hook-form` import), so generated hubs pass without a disable comment. `adicionar/`, `new/`, `[id]/editar/` and `[id]/edit/` pages stay errors.

  `generate crud` remains the generator for single-package apps. The docs gain a walkthrough (parent and child definitions, customization, a sub-resource tab, a preset, the specs, CI), a definition reference in the CLI README, and agent rules in the generated apps' `AGENTS.md` and CRUD skill: prefer `generate module` in a monorepo, never edit generated files, run `--check`.

- 7388917: `telamonjs lint`, `generate crud` and `add admin` read `messages/<locale>/<namespace>.json`: when `messages/pt-BR/` is a directory, `i18n-untranslated` checks every namespace file, a new module's messages get their own file, and keys added to an existing namespace are merged into its file. The single `messages/<locale>.json` layout is unchanged and stays the template default.

## 1.8.0

### Minor Changes

- 6dc42f4: `telamonjs migrate` and the `prefer-subpath-import` lint rule no longer point a `'use client'` file at the `@telamonjs/ui/server` entry: there `createPaginatedResponse` goes to `@telamonjs/data` (the same function, client-safe), and the report notes when the app's `package.json` lacks that dependency.

  `telamonjs link` warns, per package, when the local checkout is older than the range the app pins (`local checkout ui@1.15.3 is behind the pinned ^1.18.0 — pull it`; for an entry already linked, the range committed at `HEAD`). New `--quiet` flag: only warnings and errors are printed, so a post-commit hook can relink silently; the monorepo template's `post-commit` uses it, and the docs show the same hook for a single app.

## 1.7.1

### Patch Changes

- 132d129: Generated apps mount `@telamonjs/ui`'s `AppProviders` in `src/components/providers/app-providers.tsx` instead of wiring next-intl, the i18n context, the session and React Query by hand. Icon-only buttons (row actions with a `tooltip`) now show their hint on hover right away, and the theme provider is in place.

## 1.7.0

### Minor Changes

- 008d872: `telamonjs link` / `unlink` in multi-app workspaces.

  - In a workspace (`pnpm-workspace.yaml` globs, or `workspaces` in the root `package.json` for npm and yarn), both commands now edit every package, the root included, and every `@telamonjs/*` entry of `dependencies` and `devDependencies` (not only `@telamonjs/ui` in one app). `workspace:` dependencies are left alone.
  - With pnpm, packages with peer dependencies (`ui`, `auth`, `permissions`, `queue`) become injected `file:` dependencies and the others (`cli`, `logger`) a `link:`; every `workspace:^` dependency of a linked package (transitively) gets a root `pnpm.overrides` entry. npm and yarn workspaces get `file:` specifiers and the override in the root `overrides` / `resolutions`.
  - `unlink` restores each entry's specifier committed at `HEAD` (else `^` + the latest published version); a round trip leaves the files byte-identical.
  - `--package` takes several directories or `package.json` paths to limit the scope.
  - Single-app projects behave as before.
  - The `--monorepo` template's pre-commit hook unlinks when any workspace `package.json` is linked, not only `apps/web`.

## 1.6.0

### Minor Changes

- bac2ee3: Generated apps use Prisma 7 (7.10.1). The connection URL moves out of `schema.prisma`: the Prisma CLI reads `prisma.config.ts`, and the app connects through a driver adapter in `src/lib/prisma-adapter.ts` (`@prisma/adapter-pg` with `pg`, or `@prisma/adapter-mariadb` with `mariadb` for MySQL). The seed and `prisma.config.ts` load `.env` with `dotenv`, since Prisma 7 no longer does. In the monorepo, `packages/shared` gets the same client and its own `prisma.config.ts` reading the root `.env`, and a MySQL monorepo no longer ships the PostgreSQL migration. After a schema change, run `prisma generate`: `migrate dev` no longer does it. Existing apps are unaffected.

## 1.5.0

### Minor Changes

- def6add: `telamonjs migrate [--dry-run] [--cwd <dir>] [--transform <name...>]`: a codemod for an app's `@telamonjs/ui` imports. `subpath-imports` (default) moves the deprecated root names to their subpath, keeping aliases and `type` modifiers; `query-params` (default) retypes `queryFn` params from `PaginationParams` to `ListQueryParams` when that is unambiguous; `unwrap-asqueryfn` (opt-in) replaces `asQueryFn(fn)` with `fn`. Idempotent; files it cannot rewrite safely are listed for manual review. New `telamonjs lint` rule `prefer-subpath-import` (warning) flags the same deprecated root imports, and `generate crud` now imports `SemanticCard`/`SemanticField` from `@telamonjs/ui/detail`.

### Patch Changes

- d8d0a28: commander 15. The CLI and generated apps now declare Node `>=22.12.0`, the floor commander 15 declares. Commands that take no arguments reject extra ones (`error: too many arguments`) instead of ignoring them.
- bb8a587: The monorepo template's API `JwtAuthGuard` reads `?token=` only on SSE requests (`allowQueryToken: sseOnlyQueryToken`), so a session token in a URL is never accepted on a normal route.

## 1.4.4

### Patch Changes

- 6493dca: Generated apps: the middleware refuses writes to `/api/*` whose `Origin` is another origin (403). The SameSite=Lax session cookie still rides a form or no-cors POST from a sibling subdomain or another localhost port. Requests without an `Origin` pass, and `/api/auth/*` keeps Auth.js's own check.
- e95698f: Generated apps: the production compose maps the chosen port to the image's port 3001, so `--port` other than 3001 works in Docker. A MySQL app starts without the bundled PostgreSQL migration, which Prisma refused (P3019); the setup names the first migration (`--name init`), so creating it no longer waits for input.

## 1.4.3

### Patch Changes

- d416ac4: `telamonjs link` adds an override for every package the checkout's `@telamonjs/ui` declares as `workspace:^`, now `@telamonjs/data` as well as `@telamonjs/logger`. Before, `pnpm install` failed with `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND` against a checkout of ui 1.10.0 or later. `telamonjs unlink` removes them all.

## 1.4.2

### Patch Changes

- 7289ce5: Generated apps:

  - The seed creates the default admin only on an empty database and never changes an existing account. In production the first admin's password comes from `SEED_ADMIN_PASSWORD`, and the container stops if the seed fails.
  - `docker-compose.prod.yml` reads `NEXTAUTH_SECRET` and `DB_PASSWORD` (plus `SEED_ADMIN_PASSWORD` on an empty database) from the environment and binds the database port to `127.0.0.1`.
  - `next.config.js` starts with an empty `images.remotePatterns`; add the hosts your images come from. Existing apps: replace `hostname: '**'` with those hosts.
  - The Docker image builds again (the Prisma schema is copied before install) and includes the migrations; the entrypoint retries `prisma migrate deploy` until the database answers. `.gitignore` no longer ignores `prisma/migrations/**/*.sql`.
  - `telamonjs db dump` keeps `database/dumps/` out of git.
  - Granting roles or permissions (user roles, invitations, role permissions) is limited to permissions the acting user holds; only an admin grants the `admin` role, and a user can't edit another with more access.
  - Deleting a role takes effect on its holders' next request.
  - The single-app audit log records the client IP added by the reverse proxy (`TRUSTED_PROXY_HOPS`, default 1).
  - `telamonjs generate crud` emits Route Handlers that require `<name>.read` / `<name>.write`, registers both codes in `src/rbac.ts` (run the app's `db:seed` script afterwards), and stops in apps created before CLI 1.2.0, which have no RBAC.

## 1.4.1

### Patch Changes

- 9999637: `generate crud` finds the Prisma schema in more places: `package.json#prisma.schema`
  (file or folder), a multi-file `prisma/schema/` folder (`prismaSchemaFolder`, nested
  folders included) and the monorepo's `packages/shared/prisma`, also when run from
  `apps/web` inside a pnpm workspace. When schema detection is on and the schema or the
  model is missing, it now stops with an error that lists where it looked (or which
  models the schema has) instead of quietly generating placeholder fields;
  `--no-prisma-schema` still generates generic fields on purpose.

  The schema parser no longer truncates a model at a `}` inside a string (`@default("{}")`)
  or a comment, ignores commented-out models, reads `@default(cuid())` whole, and matches
  `--model` literally instead of as a regular expression.

  Formatting the generated files works for paths with spaces (Prettier gets an argument
  list instead of a shell string), never downloads Prettier when the app doesn't have it,
  and a failure now prints Prettier's reason instead of a generic "not found".

  The build fails when `dump.sh` or `restore.sh` cannot be copied into `dist`, instead of
  publishing a CLI whose `db dump` / `db restore` break at runtime.

  When the automatic setup of `create` (Docker, migrate, seed) fails, it prints the error and
  a hint, and shows the manual steps instead of claiming the app is ready.

## 1.4.0

### Minor Changes

- 8df1d26: `telamonjs add admin invitations`: email invitations for apps generated by `telamonjs create`, in both layouts. Adds an `Invitation` Prisma model (only the sha256 of the link's token is stored, 7-day expiry, `EXPIRED` computed on read), `invitations.read`/`invitations.write`, `GET/POST /invitations`, `POST /invitations/:id/resend` (rotates the token), `PUT /invitations/:id/revoke`, and the public `GET /invitations/by-token/:token` and `POST /invitations/accept` (creates the user with the invited roles and marks the invitation accepted in one transaction; every unusable token gets the same 410). The web side gets `/admin/convites` (invite dialog, resend/revoke row actions) and a public `/convite/<token>` page that creates the account and signs in. Mail goes through a port the app implements, console-only by default: `sendMail()` in `src/lib/mail.ts`, or the `MAIL_SENDER` provider of `apps/api/src/modules/mail` in the monorepo. The accept link is built from `NEXTAUTH_URL`, noted in `.env.example`.

## 1.3.0

### Minor Changes

- 19a0023: New `telamonjs add admin <audit|parameters> [--dry-run] [--cwd <dir>]`: scaffolds an admin-kit module into an app generated by `telamonjs create`, single app or monorepo. `audit` adds an `AuditLog` model, the `audit.read` permission, `GET /audit` (filters `entityType`, `entityId`, `userId`, `action`, `from`/`to`) and `GET /audit/:id`, and a read-only `/admin/auditoria` list with an `AuditChangesViewer` view dialog; the monorepo API records every mutation through `createAuditInterceptor`, the single app's users and roles Route Handlers call a new `src/lib/audit.ts`. `parameters` adds a typed `Parameter` model, `parameters.read`/`parameters.write`, a CRUD API, a typed getter, an unauthenticated `GET /parameters/public?keys=` for public parameters and a `/admin/parametros` page. Each run appends a marked Prisma block (or its own file in a multi-file schema), adds the permission codes to `rbac.ts`, a menu entry with `permission` and pt-BR/en/es messages; it is idempotent, never migrates, and refuses apps that are not template-shaped (adopt the runtime pieces there). The templates' users module now revokes a user's sessions (`sessionsRevokedAt`) when their password changes.

  Fix in the monorepo template: the web API client now shows the API's error message. The superjson middleware wraps error bodies too (`{ json: { message } }`), so the client fell back to its generic text.

## 1.2.0

### Minor Changes

- 5f74898: New apps ship database-backed RBAC. The template's Prisma schema replaces the `RoleName` enum with the RBAC tables of `@telamonjs/permissions` (`Role`, `Permission`, `RolePermission`, `UserRole`); `User` gets `roles`, `active` (was `ativo`), `accessChangedAt` and `sessionsRevokedAt`. The seed syncs a code-defined permission catalog (`src/rbac.ts`) with `diffPermissionCatalog`, and creates a built-in `admin` role holding every permission plus the admin user with it. Sign-in materializes roles and permission codes into the session token; on every renewal `sessionState` signs out deactivated or revoked users and refreshes stale claims. The single app gets `/admin/papeis` (role CRUD and a `PermissionMatrix` tab), multi-role assignment and activate/deactivate in `/admin/usuarios`, a `PermissionsProvider` around the shell, menu and CrudConfig permissions, and `requirePermission()` in every Route Handler. The monorepo moves `src/rbac.ts` to `packages/shared` (`./rbac`) and replaces the API's `AdminGuard`/`@AdminOnly()` with a global `createPermissionsGuard` and `@Permissions(...)`, plus a `roles` module (CRUD, `GET roles/matrix`, grant/revoke). Existing apps are unaffected.

## 1.1.9

### Patch Changes

- 647bdbf: `SignInForm` and `ForgotPasswordForm`: localized credentials sign-in over next-auth (zod validation, password visibility toggle, pending state, next-auth error mapping with per-code overrides, same-origin `?callbackUrl` only, `onSubmit`/`onSuccess` overrides) and a forgot-password form that never reveals whether an account exists. The CLI app template's sign-in page now uses `SignInForm` instead of its own copy.

## 1.1.8

### Patch Changes

- 5fd314b: New `@telamonjs/data/nest` entry (needs `@nestjs/common` 10 or 11, an optional peer; never imports `@prisma/client`). `PrismaExceptionFilter` answers Prisma errors with HTTP statuses (P2002 → 409 with `field`, P2003 → 400, P2025 → 404, P2011/P2012/P2014 and validation errors → 400, P1000–P1003 → 503, other codes → 500 logged), matching them by shape so only Prisma errors reach it; English messages, overridable per code with `messages`. `HealthModule.forRoot({ checks, inject?, imports?, path?, decorators? })` serves `GET /health` with `{ status, timestamp, uptime, <check>: 'connected' | 'disconnected' }` and answers 503 when a check is down. The monorepo template's API now uses both instead of its own filter and health controller, and requires Node 22.12+.

## 1.1.7

### Patch Changes

- 6a0b542: `arrayQueryFn(fetchAll, { searchFields?, filterFields? })`: a `queryFn` for an endpoint that answers a plain array. It searches, filters, sorts and pages the array in memory and resolves a real `PaginatedResponse`, so apps stop hand-writing one-page wrappers. The generated app's `AGENTS.md` points to it.

## 1.1.6

### Patch Changes

- 213e737: `CrudConfig` takes API clients and actions as they are typed, so the `asQueryFn` / `asCreateFn` wrappers can go:

  - **`query.queryFn` receives `ListQueryParams`**, the params ListPage actually sends: `page`, `pageSize`, `search?`, `sortBy?`, `sortOrder?`, `filters?`, with `sortBy` always ONE column as a `string` (the list reduces its `SortField[]` sort to the first field before calling `queryFn`, as it always did). A client typed `(params?: { page?: number; sortBy?: string; status?: string; ... })` or `(params: Record<string, unknown>)` is now a `queryFn` as is: `queryFn: api.list`. `ListQueryParams` is exported. `asQueryFn` keeps working (an unchecked cast, for a client that still does not fit, such as one whose result is not typed `PaginatedResponse<T>`).
  - **`ListQueryState.params`** (what `toolbarContent` and `list.onExport` get) now holds the params exactly as `queryFn` gets them, as its docs always said: `sortBy` is the first sort column's string with its `sortOrder`, not the `SortField[]`. The full sort is still in `state.sorting`. An `onExport` that passed `params` to its client sent an array as `sortBy` before; it now sends the column.
  - **`CrudConfig<T, TFormData, TResult = T>`** (and `MutationsConfig`): a third type argument says what `create`/`update` resolve in `data`, the entity by default. Actions that answer `ActionResponse<{ id: string }>` or `ActionResponse<unknown>` compile with `CrudConfig<Row, RowFormData, { id: string }>` (or `unknown`) instead of a cast, and `onSuccess(result)` gets that type. Configs that return the entity change nothing and keep a typed `onSuccess`. `CrudConfigWithAnyForm<T>` (what `ListPage` takes) accepts every `TResult`.

  ### Upgrading

  Code that calls `config.query.queryFn` itself, or a helper typed against `(params: PaginationParams) => ...`, no longer compiles (`Type 'SortField[]' is not assignable to type 'string'`, or `Argument of type 'CrudConfig<...>' is not assignable to parameter of type 'CrudConfig<...> & { query: { queryFn: (params: PaginationParams) => ... } }'`). The fix is one type name: use `ListQueryParams` where the helper types the `queryFn` parameter.

  ```diff
  -import type { PaginationParams, PaginatedResponse } from '@telamonjs/ui'
  +import type { ListQueryParams, PaginatedResponse } from '@telamonjs/ui'

   export function withExternalFilters<T>(
  -  config: T & { query: { queryKey: readonly unknown[]; queryFn: (params: PaginationParams) => Promise<PaginatedResponse<any>> } },
  +  config: T & { query: { queryKey: readonly unknown[]; queryFn: (params: ListQueryParams) => Promise<PaginatedResponse<any>> } },
     extraParams: Record<string, unknown>
   ): T {
     ...
  -      queryFn: (params: PaginationParams) => originalQueryFn({ ...params, ...cleaned } as PaginationParams),
  +      queryFn: (params: ListQueryParams) => originalQueryFn({ ...params, ...cleaned } as ListQueryParams),
  ```

  The same goes for a scoped `queryFn: (params: PaginationParams) => base.query.queryFn({ ...params, filters })` and for a test that calls `config.query.queryFn(params)` with `params: PaginationParams`. An API client typed `(params: PaginationParams)` keeps working as a `queryFn`; only code that _calls_ one needs the new name.

  Then the wrappers can be deleted: `queryFn: asQueryFn(api.list)` → `queryFn: api.list`; `mutationFn: asCreateFn<Row, RowFormData>(createAction)` whose action resolves `{ success, data?: { id } }` → `mutationFn: createAction` plus `CrudConfig<Row, RowFormData, { id: string }>`. A component or helper that receives such a config types it `CrudConfigWithAnyForm<T>` rather than `CrudConfig<T, TFormData>` (which expects the entity in `data`).

## 1.1.5

### Patch Changes

- 3fc8c80: `CrudConfig` accepts more of what apps already write, so these casts and wrappers can go:

  - **`mutations.getForEdit` may resolve the entity** (`TFormData | T`), so `getForEdit: api.getById` compiles without `as any` or an `asGetForEdit` wrapper. The edit form reads the fields it declares by name, as it always did.
  - **`headerConfig.iconColor` and `headerConfig.gradient` may be functions of the record** (`iconColor: r => (r.active ? 'green' : 'gray')`). Before, a function only compiled with a cast and was silently ignored at runtime; now it is resolved, falling back to `gray` and the default gradient when there is no record (the create dialog).
  - **`dialogs.*.defaultValues` accepts form-only keys** (`Partial<T> & Record<string, unknown>`): a create dialog can preset `categoryId` without a cast; keys of `T` keep their type.
  - **A `crud` field's `listFields` takes SubList columns** (`{ header, accessorKey | accessorFn, cell? }`, the `SubListField` type), the shape the sub-list always rendered, instead of `FormField` only. Drop the `as any` on each entry (and any `enableGlobalFilter` on it: the sub-list searches every column anyway).

  These casts are not needed with the current types and can simply be deleted: `columns: columns as any` (`ColumnDef<T>[]` is accepted), `headerConfig.badge.field: '...' as any` and `badgeField()` (`field` is a `string`), `mutations: { getForView } as any` and `readOnlyMutations()` (every mutation is optional). A local `asQueryFn` copy can be replaced by the one `@telamonjs/ui` exports.

## 1.1.4

### Patch Changes

- cc2f6ff: `@telamonjs/ui` no longer lists `framer-motion` or `@prisma/client` as peer dependencies: only `DashboardFullscreen` used framer-motion (for a fade-in, now CSS), and nothing imports `@prisma/client` (the server helpers build Prisma's object shape). Apps can drop both if nothing else of theirs uses them. Generated apps no longer install `framer-motion`.

## 1.1.3

### Patch Changes

- eb8e276: `telamonjs db dump` / `db restore` report failures correctly. A failing `pg_dump` used to print
  "Dump created successfully" and leave an empty `.sql.gz` that `db restore` then offered as a valid
  backup; it now fails, removes the partial file and says so. In `db restore`, a failed connection
  or a corrupt dump now prints its error message (under `set -e` the checks never ran), and a failed
  `prisma migrate deploy` after a successful restore only warns, as documented, instead of making the
  whole restore exit as failed.
- 5abed37: Raise the minimum versions of runtime dependencies to the current minors (no peer range changes).

  - `@telamonjs/ui`: `recharts` `~3.3.0` → `~3.11.0`; the `@radix-ui/react-*` primitives,
    `@tiptap/*` `^3.35.0`, `react-aria` `^3.53.1`, `react-stately` `^3.51.0`, `zustand` `^5.1.0`,
    `date-fns` `^4.4.0`, `dompurify` `^3.4.18`, `react-grid-layout` `^2.3.0`, `react-is` `^19.3.1`,
    `@tanstack/react-virtual` `^3.14.26`, `@uiw/react-textarea-code-editor` `^3.1.3` and
    `@vis.gl/react-google-maps` `^1.10.2`.
  - `@telamonjs/cli`: `fs-extra` `^11.4.1`. Apps created by `create-telamonjs-app` pin the same
    updated versions (`@radix-ui/*`, `@auth/prisma-adapter`, `date-fns`, `zustand`, `postcss`,
    `autoprefixer`, `prettier`, `prettier-plugin-tailwindcss`, `tsx` and friends).

- 4ea79f7: Export peers are lazy and optional.

  - `papaparse` is no longer a peer: `exportToCSV` writes RFC 4180 CSV itself (UTF-8 BOM, CRLF, same quoting). Columns that share a header no longer collapse into one.
  - `jspdf` and `jspdf-autotable` are now **optional** peers (`peerDependenciesMeta`), loaded with `import()` only when a PDF is exported. Without them the app still builds, and the PDF export fails with a localized toast naming the packages to install (new message `data.exportMissingPeer`) instead of a module-not-found error. `exportToPDF` returns a `Promise<void>` (it returned `void`) and rejects with an error naming both packages.
  - `scripts/check-lazy-deps.mjs` now fails the build if any file in `dist/` statically imports an optional peer.

  **Apps:** nothing to change; PDF export keeps working where `jspdf` + `jspdf-autotable` are installed. Apps that never export PDF can drop them, and every app can drop `papaparse` and `@types/papaparse` unless it uses them directly. New apps from `create-telamonjs-app` keep the `jspdf` pair and no longer list `papaparse`.

- 21eef48: Excel export no longer depends on SheetJS: the `xlsx` peer is gone. npm only carries `xlsx` 0.18.5, flagged by CVE-2023-30533 (prototype pollution) and CVE-2024-22363 (ReDoS), and the fixed builds are published outside the registry. `exportToExcel` now writes the workbook itself (OOXML parts, zipped with the platform `CompressionStream`), with no dependency at all.

  - Same output: columns, headers, cell values, filename, sheet name and 10–50 character column widths. The header row is now really bold on a light gray fill (SheetJS community silently ignored that styling).
  - Sheet names follow Excel's rules instead of throwing: at most 31 characters, `\ / ? * [ ] :` become spaces.
  - `exportToExcel` and `exportTableData` return a `Promise<void>` that resolves once the download starts (they returned `void`); await it to catch failures.

  **Apps:** nothing to change. `xlsx` can be removed from the app's dependencies (`pnpm remove xlsx`) unless the app uses it directly. New apps from `create-telamonjs-app` no longer list it.

## 1.1.2

### Patch Changes

- Scaffolded apps start on `@telamonjs/ui` ^1.3.0.

## 1.1.1

### Patch Changes

- Scaffolded apps start on `@telamonjs/ui` ^1.2.0 and `@telamonjs/queue` ^1.2.0.

## 1.1.0

### Minor Changes

- d2a50d7: New `telamonjs link [--ui <path>] [--package <path>]` and `telamonjs unlink [--package <path>]` commands switch an app between the published `@telamonjs/ui` and a local TelamonJS checkout, so apps no longer carry their own script. `link` follows the documented recipe: an injected `file:` dependency on the checkout's `packages/ui`, plus the required `pnpm.overrides["@telamonjs/logger"]` link in the workspace root's `package.json`. `unlink` removes both and restores the range committed at `HEAD`, else `^` plus the latest published version, never the checkout's own version. The edited `package.json` is `apps/web/package.json` when it exists, else `./package.json`. Neither command runs `pnpm install`.

  Monorepo template: `@telamonjs/cli` is now a root devDependency; `telamonjs:link`/`telamonjs:unlink` and the husky hooks call the command, and `scripts/telamonjs-mode.mjs` is gone. `post-commit` relinks when `node_modules` still holds the injected checkout, and `pre-commit` also stages the root `package.json`. Both templates' `next.config.js` treat a `file:` range as link mode too.

## 1.0.3

### Patch Changes

- 941da22: Scaffolded apps now use `@telamonjs/auth` instead of hand-rolled auth on raw `@auth/core`. The NextAuth config (single app and monorepo `apps/web`) uses the `jwt` and `session` callbacks of `createAuthCallbacks()` from `@telamonjs/auth/next` directly. `authorize()` returns the session contract: `role` is a `RoleInfo` and `permissions` is an array, and `authTime`/`accessAt` are stamped at login. The monorepo API's `JwtAuthGuard` extends `createJwtAuthGuard()` from `@telamonjs/auth/nest`, and its `resolveUser` still rejects inactive or deleted users and reads the role from the database. `@Public()` now comes from the package, and the API no longer depends on `@auth/core` directly (it is a peer of `@telamonjs/auth`). Role checks read `role.code`.

  Monorepo husky hooks: `post-commit` only relinks `@telamonjs/ui` when `node_modules` still resolves to the local checkout. Before, every pnpm-installed package counted, because each one is a symlink. `pre-commit` now aborts the commit when the lockfile update fails, and shows the error.

## 1.0.2

### Patch Changes

- Monorepo template: leaving link mode (`telamonjs:unlink` and the pre-commit hook) restores the committed `@telamonjs/ui` range, or the latest published version, instead of the local checkout's version, which may not be on npm yet. The logic lives in one `scripts/telamonjs-mode.mjs` shared by the scripts and the hooks.

## 1.0.1

First public release of `@telamonjs/cli`. Release notes: [CHANGELOG.md](https://github.com/telamonjs/telamonjs/blob/main/CHANGELOG.md).
