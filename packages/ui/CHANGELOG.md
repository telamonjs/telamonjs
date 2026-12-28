# Changelog

## 1.85.0

### Minor Changes

- d056c97: `display: 'button' | 'menu'` on a `BulkAction`: a button of its own, or an item of the "⋯" menu, whatever the other actions do. Buttons that do not fit the width go to another line. Without it, the rule is the same: `delete`, `export` and a single other action are buttons, two or more others go in the menu.
- d754afb: A `BulkAction` with `preview` now uses its `confirmDialog`, which was ignored: the preview dialog takes `title`, `subtitle`, `icon`, `iconColor`, `confirmText` and `cancelText` from it, and keeps `summary` as the description. An action that already had both changes its look: remove `confirmDialog` to keep the old one.

  - `confirmText` and `cancelText` may be functions of the rows ("Accept 2 proposals"), with or without `preview`.
  - With `preview`, the functions get only the rows that will run, and are not called when every row is blocked.
  - `description` is optional.

- be29073: `<FileUpload compact>`, and `compact: true` on a `fileupload` field: one line, as high as an input, with a button, the name of the file, its progress and the X that removes it. The rules, the errors and the props are those of the full look, and a file can still be dropped on it.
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

### Patch Changes

- 8344c3e: - The bar of the bulk actions goes to another line when its buttons do not fit: on a phone "Export", "Delete" and "Clear selection" ran out of the screen, and in a list with pages the bar pushed the add button out. Where they fit nothing changes.
  - A stat as a badge (`position: 'chips'` of a dialog header, `DetailHeader`) is one line, never wider than its container: a long value is cut, with the whole text in its `title`. On a phone the icon of a dialog header with badges or chips is on the line of the title.
  - The strip of tabs of a form moves to the tab that opens out of sight, with an error of the submit for example. The active tab is also no longer under the chevron, in `ContentTabs` too.
- 39ec9f7: `minDate` and `maxDate` of a field with a dotted name (`period.end`) are checked on submit, and a `{ field: 'period.start' }` limit follows a nested field, in `date` and `month` fields. **A form can now refuse a date it used to let through** on submit, typed or already in the record: these limits were ignored there.
- 651dd08: `FileUpload showPreview={false}` shows a file that was refused or failed to upload, with its error and the X that removes it. The error was hidden with the list, and the file still counted for `maxFiles`.
- 637129c: A toolbar select with `loadOptions` keeps the label of the chosen option when another filter changes the `queryKey` of the list. It read as "All" until the options loaded again.
- 9812115: `MultiSelect` and `DetailPage` leave no timer running after they unmount (the screen reader announcement, the 2 s of "Copied!"). Copying a field again starts the 2 s again.
- 67e02db: A list with `toolbar.collapse: false` wraps its toolbar from 768 to 1023 px, where the row scrolled sideways with its last buttons out of sight. From 1024 px nothing changes.

## 1.84.0

### Minor Changes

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

### Patch Changes

- 74a4a74: The toolbar of a `ListPage`:

  - With `toolbar.title`, a row that does not fit moves the counter, Export and Refresh into the "⋯" menu before the title is cut and before the `select` filters leave the row. Before, the title was cut with the counter still there.
  - From 768 to 1023 px it is one row that collapses as it does on a desktop, instead of a grid of up to five lines. Controls of your own in `toolbarPrepend` and `toolbarContent` sit in that row too.
  - It no longer stays collapsed on a wide screen after passing through a phone width (a small tablet that turns).
  - `TabToolbar` has `actionsFirst`: with `collapse='auto'`, the page's actions leave the row before the `Secondary` controls.
  - `TabToolbar.PeriodSelector` takes `icon={null}` to show no icon.

## 1.83.0

### Minor Changes

- b2e93ff: `urlParam` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `CrudViewDialog` and `CrudEditDialog`: a dialog that your own page opens by the address (`?view=<id>`), outside a `ListPage`, names its query param, and the browser's Back asks before it closes the dialog with unsaved changes. Before, what was typed was lost without a question. It covers `useDialogDirty`, the section forms of the portal and the dialogs opened inside this one. The dialogs of a `ListPage` are as before.
- ef6011d: An app can be on zod 3 or on zod 4 (peer `^3.0.0 || ^4.0.0`). On zod 3 nothing changes. On zod 4 the forms work the same, types included:

  - a hidden field that the schema refuses does not stop the form, the rules between the visible fields still run and their values still leave converted (a price in cents);
  - a section edited in `ViewPortalDialog` is validated by its own fields of the whole schema. As on zod 3, a schema with rules between fields (`refine`/`superRefine`) gives no validation to the section: pass `edit.validation`;
  - `setupZodLocale` and `AppProviders` translate the messages of zod;
  - `cpf()`, `cnpj()`, `uniqueCPF()` and the others have the type that `z.string().refine()` has in the zod of the app.

## 1.82.0

### Minor Changes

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
- b80c0b2: `DetailHeader` takes `error`, the one of the query: when the record failed to load, the title says so instead of "Loading...". Pass it beside `item`: `<DetailHeader item={data ?? null} error={error} … />`. The dialogs with a function `title` do this already.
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

- 4526b9b: - **The default changes:** with `useTabs`, a form section hidden by `visibleWhen` takes its tab away, and so does one with no field to show (all hidden, or `editOnly` in a create form). Before, the tab stayed and opened a hidden or empty section. When the open tab goes, the first one opens; the steps, the dots, "Next" and the jump to the tab with an error count only the tabs on screen.
  - `badgeTone` on a `TabItem` (`ContentTabs`, `AdminTabs`, `ContentPortal`) colors the count of the tab: `'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'purple'`.
- 0c7441c: - **The default changes:** a `ListPage` that failed to load says when it last tried ("Last try at 14:32:05"), so that a click on "Try again" that fails again is seen to have tried. `QueryErrorState`, `DataTable` and `InfiniteList` show the same with `errorAt` (the query's `errorUpdatedAt`); without it they are as before.
  - `EmptyState` takes `actionIcon`, the icon of its button: "+" as before when left out, `null` for none.

  For the tests of an app: an empty `ListPage` shows two create buttons with the same name, the one of the toolbar and the one of the empty state (the second came in 1.75). Find the first by its test id, `toolbar-add-button`.

- 1560f14: `toolbar.showColumns`: a "Columns" button on infinite, embedded and reorderable lists, where the user hides columns, as the paginated table already had. A hidden column leaves the table, the cards of a phone and the exported file. In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ showColumns: true }}>`).

  - The choice is kept per table (`tableId`) while the app is open, in the same place as the paginated table's.
  - `enableHiding: false` keeps a column out of the chooser. The selection and the actions always show; `meta.exportOnly` columns are always exported.

- 70dada3: `ListPage` needs less around the create button and for lists that only read:

  - `list.onAdd` is what the create button does (toolbar and empty state) instead of opening `dialogs.create`: go to a page, open your own dialog. The button shows without `dialogs.create`; `permissions.create` still hides it.
  - `list.emptyAction` replaces the create button of a list with no rows (`null` for nothing there). With a search or filter active, "Clear search and filters" stays.
  - `ReadOnlyCrudConfig<T>` is the config of a list that only reads, without `form` and `mutations`. `ListPage` and `withScope` take it. `CrudConfig` still promises `mutations`, so code that reads `config.mutations.getForView` keeps compiling.
  - `ListPageProps` is exported.

- 04590d7: `list.statusBar` chooses what the bar under an infinite (or reorderable) list shows: `count: false` hides "100 of 129 items", `allLoaded: false` hides "All items loaded", and `separator: true` puts a line between the count and `footerContent` that goes away when `footerContent` wraps to a line of its own. For every list: `<ListDefaultsProvider statusBar={{ allLoaded: false, separator: true }}>`, field by field under the list's own. `InfiniteList` takes the same `statusBar`.
- c1741e2: Lists, small ones:

  - `list.onExport` also gets `visibleColumns`, the ids of the columns on the screen, in order: `onExport: ({ params, visibleColumns }, format) => …`.
  - `confirmDialog` of a bulk action takes `icon`, `iconColor` and `subtitle`, as the one of a row action does.
  - `SelectGroup` and `SelectLabel` are exported by the root.
  - **The default changes**: the export of `DataTable` leaves out the columns hidden in its column chooser, as the one of `ListPage` does.
  - **The default changes**: a text typed in the "Filters" panel is applied when the panel is closed with Esc or a click outside. Without `toolbar.filtersMenu` it was lost.
  - **The default changes**: `DataTable enableRowSelection` selects. Without `enableSelection`, its checkboxes did nothing.
  - **The default changes**: a destructive action is red in the "⋯" menu of a row and of the bulk bar, the delete of the list included.

- 3067c2f: **The default changes**, on a phone only (below 768px): controls have 44 px to touch, and fields have text that iOS does not zoom into.

  - The footer buttons of forms, wizards, confirmations, the view and portal dialogs and the Filters sheet are 44 px high (40 before).
  - The X of a dialog, a sheet and a filter chip, a switch, the "⋯" of a card, "Clear filters" and the buttons in a dialog header's `actions` keep their drawing and get a 44 px touch area. Areas do not overlap: the header's actions and the lines of filter chips are further apart for that.
  - The page buttons of a paginated table are 44 px high and 36 px wide to touch.
  - The search of the selectors, `Command`, `HelpDrawer`, sub-lists, the dashboard header and the queue screens, and the text of `RichTextEditor`, have 16 px on a phone. On a desktop, the search of `PopoverSelector` and `HelpDrawer` keeps the 14 px it was already drawn with.

  `Button` keeps its sizes.

- 4cad962: A sixth status tone, `'purple'`, wherever a `StatusTone` goes: badges, dots, notices, counts of the menu, tabs and toolbar buttons, `Progress` and cards, and the `tones` of a module definition. For a state that is none of the others, such as "in review".

  `STATUS_TONE_BADGE`, `STATUS_TONE_DOT` and `STATUS_TONE_CARD_COLOR` have it already. A map of your own over **every** tone needs one more line to compile. In a `Record<StatusTone, string>` of classes:

  ```ts
  purple: 'border-purple-200 bg-purple-100 text-purple-800 dark:border-purple-800 dark:bg-purple-900 dark:text-purple-100',
  ```

  (or `purple: STATUS_TONE_BADGE.purple`, `purple: STATUS_TONE_DOT.purple`). A map from your own values to a tone, such as `Record<OrderStatus, StatusTone>`, compiles as it is.

- 4d7f0bd: `AdminShell`, rail layout, below `lg`: `navigation.drawer: 'list'` turns the drawer into one list, each area a heading that opens in place with its `items` and then its `configItems`, the area of the page open. `navigation.drawerFooter` puts content (the user and their menu) at the bottom of the drawer, in either form. Without them the drawer is as before.
- 1ed4889: `AdminShell`, rail layout:

  - `navigation.logoText` writes a name beside the logo in the top bar and in the drawer. The image is then decorative, so the name is read once. It starts at the left of its block, ends in "…" when it does not fit, and goes away while the panel is collapsed.
  - `navigation.collapsed` and `navigation.onCollapsedChange` collapse the panel from the app, for a page that wants the width. With `collapsed: undefined` the panel is as the person left it.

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

- 8f361f8: `ZustandForm` follows the other forms: `onDirtyChange` for the guard of a page (`useUnsavedChangesGuard({ page: true })`), and `buttonIcons`, by default the app's (`DialogDefaultsProvider`).

  **The default changes**: a dialog of the library with a `ZustandForm` in it asks before what was typed and not saved is lost, and the form drops the icons of Cancel and submit in an app with `buttonIcons={false}`.

### Patch Changes

- 63a8d7c: An `AlertDialog` or a `ConfirmActionDialog` that is open when the page loads no longer causes a hydration error, after which React drew the whole page again.
- 4abf387: Classic menu (`ModernSidebar`): the item of the current page has `aria-current="page"` and the section that holds it `aria-current="true"`. A section is no longer lit by an address that only starts the same (`/orders-old` lit the section of `/orders`).
- a693907: A `CreateForm` (or `AdminForm`) returned by `dialogs.create.renderContent` sits in the dialog as the library's own form does: its footer is the bottom of the dialog, with no strip under it, and on a phone the form that is the whole content fills the screen with one padding, not two.
- 6eeaf05: In an `AdminForm`, the error of a field is read with its control: `aria-describedby` pointed at an id nobody had. The help text (`description`) of `relationship`, `multiselect`, `time`, `fileupload` and `richtext` is linked to the control too, and `Combobox`, `MultiSelect`, `TimePicker`, `FileUpload` and `RichTextEditor` take `aria-describedby`.
- 6cfc113: A click on the label above a field goes to the field, in every field type of `AdminForm`, `WizardForm` and `ZustandForm`: before, only `file` and an app's own field with the name as its `id` got it. It focuses and nothing more (a switch does not turn, a list does not open), and stays in its own form when the page has another one with the same field. The `time` and `fileupload` fields say their label to a screen reader (`TimePicker` and `FileUpload` take `aria-label`).
- 6c9681d: Names that only a screen reader reads were always in English. They now follow the language of the app: the search, clear, columns, refresh and add buttons and the pages of `DataTable`, the input of `FileUpload`, the `Breadcrumb` primitive and the buttons of `Carousel`.

  **The default changes**: a test that finds one of them by its English name in an app in another language needs the new name. In English a few change too: "Page 2" is "Page 2 of 5", "Refresh data" is "Refresh", "Add new item" is "Add", "Search table" is the placeholder of the search. "Show filters" is the visible text "Filters", with `aria-expanded`.

- a577bb2: `AdminForm`: a rule between fields without a `path` (`schema.refine(check, 'The end is before the start')`) shows its message above the footer, where a failed submit shows its own, in tabs too. The form did not submit and said nothing. The alert is announced by a screen reader, and that of the previous submit goes away when a field blocks the next one.
- b40257b: A list that mounts right after the user clicks a link no longer cancels that navigation. The list writes its defaults (sort, filters) in the address when it mounts, and a mount between the click and the arrival of the new page replaced the navigation in flight: the click seemed to do nothing. While a navigation is under way, `useUrlSync` writes made with `replace` now go to the address only, without asking the router.
- b9c28a2: An open "⋯" menu no longer closes by itself. The row menu of `ListPage`, `DataTable`, `InfiniteList` and `SubList`, and the confirmation opened from it, stay open when the config is rebuilt (a query that arrives, a count that refreshes). The selection checkboxes and the sort buttons of `SubList` keep the focus too. In `DetailHeader`, the open menu of a `HeaderAction` stays when late stats or badges make the row too narrow: the action moves to "More actions" after the menu closes.
- 47e76e5: `RichTextEditor`: the toolbar follows the cursor. Bold, headings, lists, links and undo light up as the cursor moves and as a format is turned on, not only after something is typed, and screen readers hear them as pressed.
- 4af45c3: A rule between fields (`refine`/`superRefine`, "the end is after the start") runs in the browser also when a field hidden by `visibleWhen` fails the schema: zod skipped it, and the form was sent with the wrong dates. A complaint with no message under a field on screen (no `path`, or the `path` of a field that is not in the form) does not block, and neither does a rule that throws on the empty hidden field.
- db414e5: Four small fixes in lists:

  - The box of the column chooser is as wide as its texts ask (200 to 320 px), so its title no longer wraps in tight lines.
  - The native checkboxes of the column choosers and of "save view" are dark in the dark theme.
  - **The default changes**: the default phone card of `DataTable` leaves out a column hidden in "Columns", and the next one takes its place. It drew the first four whatever was hidden. Your own `cardComponent` is not touched.
  - An inline Edit, View or Delete button that is off, has no label and has a tooltip with `showWhenDisabled` keeps its own accessible name ("Delete Acme"), with the reason as its description. It was named by the reason, as if "Already invoiced" were an action.

- 1c2e6a1: The steps of a `wizard` field show the `description` of every field, as the rest of the form does: only the switches did, and the others pointed a screen reader to a text that was not there. The error of a nested field (`person.name`) shows under it too, instead of only blocking "Next".

## 1.81.1

### Patch Changes

- cf5b054: A form with a hidden field that the schema requires (`visibleWhen`, as the parent of a record created inside its detail page) sends the other fields converted by the schema. Until now they went out as typed: a price kept in cents went out in its main unit, and a date or a number as text. A hidden field inside a group (`person.code`) no longer stops the form without a message.

## 1.81.0

### Minor Changes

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
- f587d19: The command palette (`CommandPalette`, and the Ctrl+K of `AdminShell`) finds an item only when every word typed is a piece of its title, of its group or of one of its `keywords`, in any order, accents and case aside.

  **The default changes:** it used to take loose letters in order, so "sair" also listed "Safras e itens a receber". An abbreviation such as "cnu" no longer finds "Create New User": put it in `keywords`. The order of what is found and the results of `search` (the server's) are as before.

- 6891027: Leaving a page with unsaved changes asks first, with the same "discard changes?" question that closing the dialog already had.

  - **The default changes for the create, edit and view-portal dialogs:** with something typed in them, a link or a `router.push` to another page, the browser's Back and Forward, a change of the tab under the dialog (`useTabUrlSync`) and closing or reloading the browser tab now ask. Staying leaves the address, the dialog and the text as they were. If you had your own `beforeunload` or link handler for this, remove it, or the user is asked twice.
  - `useUnsavedChangesGuard({ page: true })` does the same for a form that is the page. It is off by default. `params: ['tab']` names the query params that take the form off the screen; changes of the others never ask.
  - A successful save never asks, nor does a `router.push` in `onSuccess`. `AdminForm` now calls `onDirtyChange(false)` before `onSuccess` and when it leaves the screen, and after a save the next changes count from what was saved.
  - Keep `<AppProviders>` in the root layout: links and closing the tab are covered anywhere, but Back needs the guard to be there from the first load.

### Patch Changes

- dcb2cc8: In pt-BR, the full-screen button of the dashboards reads "Tela cheia" and "Sair da tela cheia" (it said "Fullscreen" and "Sair do fullscreen"). An app's test that looks for the old text has to change.
- ba72f7b: The phone drawer of the classic `AdminShell` is no longer see-through in an app that defines no sidebar colours, such as every app the CLI generated so far.

  - `@telamonjs/ui/tailwind-preset`: each `--sidebar-*` falls back to the variable of the theme (`--sidebar-background` to `--background`, `--sidebar-accent` to `--accent`, and so on). An app that sets them looks the same.
  - An app whose `tailwind.config` does not use the preset gets the drawer in `--background`. To have the hover and the active item of the menu too, add `presets: [telamonPreset]` (`import telamonPreset from '@telamonjs/ui/tailwind-preset'`).
  - New apps from the CLI use the preset.

## 1.80.0

### Minor Changes

- dfd1ede: `buttonIcons: false` takes the icons off Cancel and the submit button of a form: per dialog (`dialogs.create`, `dialogs.edit`, and `dialogs.view` for the section forms of the portal), as a prop of `CreateDialog`, `EditDialog`, `ViewPortalDialog`, `AdminForm`, `CreateForm` and `EditForm`, or for the whole app with `<DialogDefaultsProvider buttonIcons={false}>`, where a dialog of its own can still turn them on. The default is unchanged: the buttons have their icons.
- 59f32df: **Change of behaviour: a `relationship` field (`Combobox`) no longer opens by receiving the focus.** Not by Tab, not as the first field of a dialog, and on a phone a tap no longer opens and closes it at once. A click, Enter, Space and the down arrow open it, and typing a character on the closed field opens it with the search started by that character. An end-to-end test that only focused the field to see the options must press a key or click. Enter picks the first result of a search, where it used to need the down arrow first, and keeps the current option when pressed right after opening. The button also keeps the name of the chosen option while a search leaves it out of the list.
- d84ab6a: A confirmation can have the header of the other dialogs: a tinted band with an icon, the title, a subtitle and a close button, and a grey footer.

  - `ConfirmActionDialog` and the `confirmDialog` of an action take `icon` (turns it on), `iconColor` and `subtitle`. The color comes from `variant` (red, green or blue); `iconColor` changes the header and never the button. The delete of the view dialog follows the one of the row (`ViewDialog`: `deleteConfirmation`).
  - `<DialogDefaultsProvider confirmHeader='tinted'>` turns it on for the whole app, the library's own confirmations included, with an icon by `variant` and a trash can for deletions. There, a row delete without a `variant` of its own (`confirmDialog: true`) is red, button included. `icon: null` leaves one plain.

  Without them nothing changes on the screen. The confirmations of the view dialog, unsaved changes, sub-lists, bulk actions and the jobs screen now are a `ConfirmActionDialog`: their buttons gained the test ids `modal-cancel` and `modal-confirm`, and a test that mocks `alert-dialog` may need the real one. `description` renders in a `<div>` instead of a `<p>`, so it takes block elements.

- b2b3abd: **Change of behaviour: a `currency` field without a value is empty and emits `null`, no longer a zero.** An optional schema with plain `z.string()` or `z.number()` must accept `null` (`.nullish()` or `.nullable()`), and so must the API behind it. A required field left empty now fails the validation instead of saving `0.00`; `z.coerce.number()` still turns the `null` into 0, so put `z.string()` before it (`z.string().pipe(z.coerce.number())`).

  - Empty shows the zero of the locale ("0,00") as the placeholder; a `placeholder` of your own wins.
  - Clearing the text, or deleting when the value is already zero, emits `null`. Typing 0 keeps 0, and a stored zero shows as "0,00".
  - In a form that submits `FormData` (`createAction`, `updateAction`), an empty `currency` is left out, as `number` and `float` already were, instead of arriving as `0.00`.
  - `disabled` reaches the input, as in the other number fields.

- 9e6e7f7: `maximizable: true` in `dialogs.view`, `dialogs.edit` and `dialogs.create` puts a button beside the close button that makes the dialog fill the screen, and back. Also a prop of `ViewDialog`, `EditDialog`, `CreateDialog` and `ViewPortalDialog`. What was typed stays, every opening starts in the normal size, and a phone has no button. Off by default.

  In pt-BR, the button that leaves the full screen now reads "Sair da tela cheia", also in the page header (`AdminHeader`, `DetailHeader`), where it was "Sair do fullscreen": a test that finds it by that name needs the new one.

  A `renderHeader` leaves `var(--dialog-nav, 0px)` free at its right for it, as it does for `navigation`.

- 50cafdb: A long menu opens on the active item, in both layouts of `AdminShell` (sidebar, area panel, compact column) and in their phone drawers. It scrolls again only when another page, area or level comes on screen, and never when the item is in sight, is the one the person just clicked, or while they scroll the menu. Only the menu scrolls, never the page.

  In the sidebar, the active entry now has `data-active` (`item` or `section`): a test with a snapshot of the shell's HTML needs an update.

- a8e02ae: **A list with `list.reorder` now looks like every other list by default**: the compact header (`uppercaseHeaders` honoured), rows as high as the others', zebra, no frame, a narrow column for the handle, and the header still while the rows scroll. It has the status bar, with the count, `footerContent` and, for who can reorder, "Drag the rows to reorder them", or the reason when dragging is off (a filter, a search, `disabled: '...'`).

  - **On phones it is a table with handles**, not cards without them. `list.mobile: 'cards'` brings the cards back.
  - **`list.frame: true`** (or `<ListDefaultsProvider frame>`) keeps the previous look: the frame, the taller rows, cards on phones and no status bar.
  - **Its bulk actions work**: they appear over the rows when some are selected. Before, the list had the checkboxes and nowhere to run the actions.
  - Loading, empty and failed states are those of an infinite list. When a refetch fails, the rows stay on screen.
  - Lists without `reorder` do not change.

  `generate module` accepts `list.footer` together with `list.reorder`, now that the list has a status bar.

- 80e2d05: `form.sectionTitles: 'always'` shows the title of the section, with its icon, in a form that has only one. It is also a prop of `AdminForm`, `CreateForm`, `EditForm`, `CreateDialog` and `EditDialog`. The default, `'auto'`, is what forms already did: titles from two sections on.
- 4a730a2: `useReturnFocus` is public: a window that an app builds directly on Radix returns the focus to what opened it, as `Dialog`, `Sheet` and `AlertDialog` do. Pass its `onCloseAutoFocus` to the Radix `Content` and render its `openerMarker` inside. In Safari, where a click does not focus a button, all of them now return the focus to the clicked button.

### Patch Changes

- 134bb68: A long value in a `relationship` field (`Combobox`) no longer widens its column. In a layout of the app whose columns take their width from the content (`grid` without columns, `auto`, a `flex` row), the button grew to the whole text and left the card. Now it shrinks and cuts the text with an ellipsis. The grids of the library's own forms already held it.
- 973a25f: Closing the edit dialog of a list no longer replaces the page with the error screen when a `title` or `headerConfig` function reads a field that only the list row has: the dialog keeps the row until it is gone from the screen, and also when a refetch leaves the row out of the loaded page (the view dialog, its footer and its delete handler included). A header function that throws (a link to a record outside the page, where only the `getForEdit` values exist) costs only the rich header: the dialog shows a plain title and the form works. The content of both dialogs also stays while they close, instead of collapsing to the header.
- f41994f: Turning a phone sideways with a dialog open no longer loses what was typed. Create, edit and view dialogs, `DialogFrame` and `SplitDialogFrame` decide between full screen and centered when they open, and keep it until the next opening. A dialog that opened centered stays usable on the narrow screen: `SplitDialogFrame` stacks its panels and the footer of the view wraps. On a phone, a map that fills its box (`absolute inset-0`) stays in the box of `SplitDialogFrame` instead of covering the header, the fields and the footer.
- 4600caf: The buttons of a form are announced by the text they show: "Salvar" and "Cancelar", no longer "Salvar formulário" and "Cancelar formulário" (the same in English and Spanish, and "Salvando..." while it saves). An end-to-end test that looked for the longer name with an exact match must use the visible text. The messages `telamonjs.form.saveForm`, `cancelForm` and `savingForm` are gone.
- 932ff45: The stats of a dialog header can be scrolled by keyboard when they do not fit: the line takes the focus and has a name ("Resumo", "Summary", "Resumen"), only while it really scrolls, on a phone and on a desktop. It never takes the initial focus of the dialog.
- 0c0ac38: The stats of a dialog header that go to a line of their own use its full width: only the first line leaves room for the close button.
- e969587: Names that a screen reader read in English follow the language of the app: the tab bars of `ContentTabs` and `ZustandForm` ("Abas", "Pestañas") and the region of the toasts (`Sonner`, "Notificações", "Notificaciones"). A `containerAriaLabel` of your own on the toaster still wins.
- ad3aea8: A `relationship` field follows the form like the other fields: `focus: true` puts the focus on it (without opening the list), a submit that its validation blocks brings the focus to it, and `disabled` disables it, as `readOnly` already did.
- 2cfb648: A long value in `RichSelector` and `RichSelectorField` no longer widens its column, the same fix as in `Combobox`: in a layout whose columns take their width from the content, the button now shrinks and cuts the text with an ellipsis.

## 1.79.1

### Patch Changes

- 68f9189: `FileUpload` puts the files under the drop zone where the two do not fit side by side (a phone, or a narrow column of a form), and the whole name of a file shows on hover when it is cut.
- 3ade0a3: The top bar of the rail layout fits a narrow screen. Below 1024 px the logo gives up width once the secondary actions went to the "⋯" menu, instead of pushing the last actions out of the screen, and the search button keeps its full size.

## 1.79.0

### Minor Changes

- 48394fa: `CalendarWithEvents`: works by keyboard, shows every event of a day, and takes any color.

  - With `onEventClick` an event is a button named by its title, and with `onDateClick` the number of the day is a button named by the full date. Without the handlers nothing looks clickable any more. Today carries `aria-current="date"`.
  - "+N more" is a button that opens every event of the day, with the same `onEventClick`.
  - `color` takes `blue`, `green`, `gray`, `orange`, `red`, `yellow` and `purple`, or any other CSS color, with readable text in the light and the dark theme. A color that is not a 6-digit hex used to lose its background.
  - Without `onEventClick`, a click on an event now counts as a click on its day.

- e8ffb2a: `CalendarWithEvents`: `onEventDrop(event, date)` lets the user move an event to another day by mouse, touch (a long press, so the page still scrolls) or keyboard (Space, the arrows, Space). `date` is the new day with the event's own time of day. Return a promise and the event shows on the new day meanwhile, and goes back if the promise rejects. `draggable: false` on an event keeps it still. Without `onEventDrop` nothing changes.
- bcab521: `CalendarWithEvents`: drop something from outside on a day. Put the calendar and a list beside it inside `CalendarDragProvider`, wrap each entry of the list in `CalendarDragItem` (`id`, `label`, `disabled`), and `onItemDrop(itemId, date)` receives the day at local midnight. It works by mouse, touch and keyboard, and the buttons inside an item stay clickable. All from `@telamonjs/ui/business`.
- a84c90f: `CalendarWithEvents` has a week view: `view`, `defaultView` and `onViewChange`, with a Month / Week switch in `views={['month', 'week']}`. The week shows every event of each day in the order of the hours, with the time of those that have one, and becomes a list of days in a narrow container. `onRangeChange({ from, to, view })` tells which days are on screen when the user navigates or changes the view. The month stays the default, and now fits a phone: in a narrow container the days have less padding and no count.
- 32cb8a6: Command palette: a search now selects the best match, whatever its type. With "new order" typed, the action "New order" comes before a screen that only matches loosely, so Enter opens it. Until now every screen came before the first action. On a tie the screens stay first.

### Patch Changes

- 70f9ef6: Dialogs with a function `title`: when the record fails to load, the dialog is named "Failed to load" instead of staying as "Loading...". The create dialog calls the function with the default values of the form (`{}` without them) where it showed "New" for any function; if the function throws, "New" is still the title. A `headerConfig` whose `title` is a function, shared with the view, shows the title of the create dialog there.
- 56f9596: After a row is deleted from its own dialog, or with its own button, the focus goes to the list instead of the top of the page. The table of a paginated `ListPage` is now a named region ("Records list"), as the other lists already were.

  A row action is disabled only while its handler returns a promise that is pending. Before, "View" and "Edit" were disabled for a moment when they opened their dialog, and the first time the focus did not come back to them.

- b3bb12e: The main button of a form is named by what is written on it: "Create", or the `submitText` of the form, where a screen reader always heard "Save form" and voice control did not find it. The same for a Cancel button with a `cancelLabel` of its own. "Save" and "Cancel" keep the names "Save form" and "Cancel form". A test that finds the button of a create form by the old name must use the text on the button.
- 39912d7: Jobs dashboard: the jobs list, the failures by cause, the manual run and the job settings are real dialogs, in the same frame as the job details. They have a name and a description for screen readers, hold the focus, and give it back when they close. On a phone, the failures by cause no longer show their text one letter per line.
- 8089b26: `ListPage`: `router.push` inside `mutations.create`, `update` or `delete` `onSuccess` is no longer lost when the dialog has a `urlParam` and the new screen takes more than 300 ms to arrive. The dialog leaves the address before your `onSuccess` runs, instead of after, where it cancelled your navigation.

## 1.78.0

### Minor Changes

- 8b0e58f: `HelpDrawer` takes a `footer`: a fixed line of your own at the bottom of the drawer (a link to the support, the version), in both tabs, under the cards and under an article, below "Was this helpful?".
- d3106ec: The command palette groups screens by area. In the rail layout of `AdminShell` each area is now a group with its own heading and the items show only their own title (before: everything under "Navigation", as `Area > Item`); typing the name of an area or of a menu group still finds its items. In your own `CommandPalette`, `group` on an item sets the heading. Two items with the same title no longer light up together, and clearing the search brings back the original order. The sidebar layout keeps its labels.
- 56715ec: The command palette shows the `badge` of a menu item, in its `badgeTone`, as the rail panel does (both layouts of `AdminShell`). Screen readers hear it with the title ("Orders 12"). In your own `CommandPalette`, use `badge` and `badgeTone` on the item.
- be63eb6: The command palette has a line under the list with its keys: arrows choose, Enter opens, Ctrl/⌘+Enter opens in another tab, Esc closes. It is hidden on phones and from screen readers, and shows in the shell's palette and in your own `CommandPalette`.
- e3dd6e8: Open a command palette item in another tab: Ctrl/Cmd+Enter, Ctrl/Cmd+click or a middle click opens its `href` (screens of the menu included) and leaves the palette open. Only `http(s)` and relative addresses open. An item without `href` runs as with Enter. Before, these keys navigated in the same tab.
- 11dc9f0: Pinned items in the command palette: `pinned` (ids or hrefs, in the order you want) puts them in a first group, "Pinned", while nothing is typed, and does not repeat them below. In the shell, `commandPalette={{ pinned }}` on `AdminShell`. Items that do not exist or that the user may not see are skipped. The app stores each user's choice; there is no pin button.
- 3b092b1: The command palette can search records on the server. `search: { load, minLength? }` on `CommandPalette`, or `commandPalette={{ search }}` on `AdminShell`: `load(query, signal)` returns items that show before the screens, in their groups and in the order received, while the screens stay filtered as before. The request waits 250 ms after the last key, the previous one is aborted, and a late answer is never shown; a line under the list says when it is searching or could not search, with the screens still usable. With `navigation.onSearch` the app's own search still replaces the palette.

  `description` on an item is a second, muted text. The palette now opens near the top of the screen instead of the center, so it stays in place when the number of items changes. A palette without `search` still needs no `QueryClientProvider`.

### Patch Changes

- 16cd0c9: Closing a dialog, sheet or confirmation that was opened without a trigger (a row click, a link, state) returns the focus to the element that had it, instead of leaving it on the page. When that element went away with its own menu or dialog, the focus goes to the button of the menu, or to what opened the first dialog. A dialog with a `DialogTrigger` still returns to it, and an `onCloseAutoFocus` that calls `preventDefault()` still decides.

  The rail layout of `AdminShell` does the same: closing the menu on a phone returns to its button, and closing the panel opened over the page returns to the button of its area.

  `CommandPalette` opens with Caps Lock on, and its shortcut no longer answers to Shift (as in `AdminShell`).

- 0091dee: The items of the command palette work with the mouse again and are drawn in full color: a click did nothing and every item looked disabled. The group headings are now small, as in the library's other command lists.

## 1.77.0

### Minor Changes

- 54da546: The create dialog can have more submit buttons: `dialogs.create.submitActions: [{ label, values, onSuccess, permission, keepOpen }]`, before the main one. `values` go over the form's before validation ("Publish"), `onSuccess` gets the created record ("Save and open"), `keepOpen` starts a new form with the default values ("Save and new"). One submit at a time, the spinner is on the pressed button, and Enter still uses the main one. `CreateDialog` takes `submitActions` too. New types: `DialogSubmitAction`, `CreateDialogConfig` (the type of `dialogs.create`).
- 2989ae4: A link opens the create dialog already filled: `dialogs.create.urlDefaults: ['type', 'client']` lets `?create=1&type=visit&client=7` fill those fields, and only those. The values are converted by the type of each field (an invalid one, or an option that does not exist, is ignored), win over `defaultValues`, and leave the address with `create` when the dialog closes. Without `urlDefaults` the address fills nothing.
- f2d86bd: A toolbar filter with `displayMode: 'select'` can load its options: `loadOptions: () => Promise<ToolbarFilterOption[]>`, for a filter by client or by unit without a hook in the page. They load when the select first opens, are cached, and show loading and error (with a retry) inside the menu. A value that came from the URL stays applied and reads as the "no filter" wording until its label arrives. More than 10 options get a search field over the loaded ones.

  `options` holds the fixed options that come first; `options: []` gives a plain "All". `TabToolbar.FilterSelect` takes `searchable`, `loading`, `error`, `onRetry` and `onOpenChange` for options you load yourself.

- 648e6f2: The select filter of the toolbar (`displayMode: 'select'`, `TabToolbar.FilterSelect`, and the dropdown the status buttons become when the row does not fit) is a real list: a `listbox` with `option`s, driven with the arrows, Home, End, Enter, Escape and by typing the first letters. It opens with the focus on the selected option and gives it back to the button. The button's accessible name says the filter and its value ("Status: Open"). It still opens on hover, and no longer takes the focus from a field someone is typing in. On touch, the menus that open on hover no longer close by themselves shortly after a tap inside them.

  **E2E tests that look for these options by role have to change**: they were `button`s with `aria-pressed`, now they are `option`s with `aria-selected`: `getByRole('option', { name: 'Open' })`. The test ids `filter-select-option-<value>` are the same.

  Each button of a `ListPage` filter has a test id of its own, `filter-select-trigger-<key>`. The shared `toolbar-filter-select-trigger` still finds it, by text or to click; there it is now the element right inside the button, so check attributes (`aria-expanded`) and classes on the new one.

- c927fe3: Form sections side by side: `column: 1 | 2` on a section of `form.sections` puts them in two columns when the dialog or the page is wide enough (its own width, not the screen's), and in one column otherwise. The order on screen, of Tab and on a phone is always the one defined. A section without `column` keeps the full width where it is, and when `visibleWhen` empties a column the other takes the whole width. A form with columns does not switch to tabs by itself past 20 fields; with `useTabs: true` the columns are ignored, with a warning in development.
- ffd7859: A list shows its rows under headings: `list.groupBy: { key, label }` in a `CrudConfig`, `groupBy` in `InfiniteList`. A heading comes whenever `key` changes from one row to the next (by week, by client); `label` gets the key and the loaded rows of the group and answers a text, a `msg()` or a node. It works with infinite scroll, selection, `expand`, the fixed actions column and the mobile cards.

  The order comes from the server: the list neither sorts nor gathers the rows. The paginated table and a list with `reorder` ignore it, with a warning in development. New type: `RowGroupConfig`.

- f86c13e: The queues panel of the jobs dashboard always shows how many queues need attention: the filter is now called "Attention" and its buttons fit a panel of about 440 px, and where they still collapse into a dropdown (a narrower panel, a phone) the dropdown says "3 need attention". For your own toolbars, `TabToolbar.FilterButtons` has `collapsedNote`, a short text that stays on that dropdown.

  The job details open in a real dialog (role, name, focus trap, focus back to the button that opened it), and the group headers of the queues table say whether they are open (`aria-expanded`).

  The job counters above the timeline follow the width of their panel: they no longer overlap or cut their labels beside a sidebar.

- 7521951: The view dialog walks the list: `dialogs.view.navigation: true` adds previous and next buttons beside the close button (and Alt+Up / Alt+Down), also in the portal view and on a phone. An infinite list loads its next page at the last loaded row, the URL follows with `replace` (Back leaves the dialog), and the portal keeps the open section and asks before leaving unsaved changes. Off by default. Standalone, `ViewDialog`, `ViewPortalDialog` and `CrudViewDialog` take `navigation={{ onPrevious, onNext, loading }}` (new type `ViewDialogNavigation`).

  `useDialogData` has a `keepPrevious` option and returns `dataId`, and drops the answer of an id that is no longer the one asked for (it could replace the current record). `useUnsavedChangesGuard` gives the focus back to where it was when its question closes.

### Patch Changes

- dbcdde1: The header of a view dialog no longer crushes the title when it has several `stats`: when they do not fit beside the title, the badge and the subtitle, they go to a line of their own below (it follows the width of the dialog, not of the screen). The badge stays beside a long title instead of falling to the next line. Headers that fit look the same. There, a long text value ends in an ellipsis with the full text in its `title`, instead of being cut at the edge.
- 0a584c2: The dialog that runs a job by hand names the queue in Portuguese and Spanish too.
- affe426: Cmd/Ctrl+K opens the search of `AdminShell` with Caps Lock on too. With Shift it is left to the browser.

## 1.76.0

### Minor Changes

- 57125b3: The queues table of the jobs dashboard has filters above the groups, each with its count: "Needs attention", "Up to date", "Paused" and "All". With one on, the groups that match show open; "All" brings back what was open before. They need the health endpoint (`getHealth` on the adapter), like the status dots.

  A queue whose latest outcome is a failure now reads "Failing" however old that failure is: its dot, its badge and the dot of its group said "OK" one hour after it. The `status` served by the API does not change, nor do the alerts built on it.

- fdbbbc2: A queue opens in place in the queues table of the jobs dashboard. An arrow before the name (none on a queue that never ran) shows the last error, the last 12 runs, how many failures in a row and since when, and the buttons "Run now" (dispatchable queues, not when read-only) and "View log" (the details of the newest run; each run opens its own). Several queues may be open, and the runs are read only while one is.

  `rowAction` on `QueueTabbedDashboard` and `QueueDashboard` adds a button or link of your own there: `rowAction={name => <Link href={`/admin/jobs/${name}`}>History</Link>}`. It is drawn with `readOnly` too.

  The failures in a row need the `failureStreak` of the health endpoint, new in this release of `@telamonjs/queue`, and `QueueTabbedDashboard`. Everything else works with the previous server version.

  On a phone or a tablet (below `lg`) the Real-time tab scrolls as one page: the queues panel is as tall as its content instead of a slice of the screen, and the jobs list keeps a height of its own.

## 1.75.0

### Minor Changes

- 374a332: `label` of a row action also takes a function of the row: `label: row => (row.paid ? 'Reopen' : 'Mark as paid')`. A label without an icon has no left margin.

  The accessible name of a labelled row action changes: "Approve John", no longer "Approve item John", and just "Approve" on a row without a known name. Update the tests of your app that find the button by that name.

- b41730e: - `SemanticCard` takes `action`: a button or link at the right of the title's line, outside the heading.
  - `StatusBadge` takes `fullLabel`, the whole text behind a short `label`: it is the tooltip and what a screen reader reads instead of the label.
  - `STATUS_TONE_BADGE` is exported next to `STATUS_TONE_DOT`: the badge classes of each status tone, for an element of your own.
  - `KanbanBoard` takes `columnWidth`: `'fit'` makes the columns share the board's width, 200px each at least (the board scrolls when they do not fit), and the dragged card follows. Default `'fixed'`, 320px, as before.
- 8770897: Column widths in lists (`InfiniteList`, `DataTable`, `ListPage`): `size` fixes a column in px, and `meta: { grow: true }` makes one column take the width the others leave, down to 128 px or its `size`. Both cut a longer text with an ellipsis. `size` had no effect before: a column that already sets it now gets that width. The loading rows of `DataTable` also have a cell under every header, the checkbox and actions columns included.
- 79b166c: `ConfirmActionDialog`:

  - Fixed: with many inputs the buttons left the screen. The dialog is now at most 90% of the screen high and only its middle scrolls; the title, the error and the buttons stay in sight. Any other `AlertDialogContent` taller than that scrolls as a whole.
  - A refused confirm moves the focus to the first failing input.
  - New `size` (the names of the other dialogs), `grid` with `span` in each input, `bodyAfterInputs`, `footerNote`, and `type: 'password'` in `inputs`. `size` and `grid` also work in the `confirmDialog` of a row action.

- d8ed5fc: `DetailHeader` takes `density`, passed to `AdminHeader`: `'compact'` is one slim row (about 50 px) with the title, the badges, the stats and the subtitle.

  In a compact page header (`AdminHeader`, `DetailHeader`) the badges keep their size and the title and the description truncate; on a phone the badges wrap under the title.

  Default change in every page header (`AdminHeader`, `DetailHeader`): the `HeaderAction priority='low'` actions also move into the "⋯" menu when the row would wrap the badges under the title, not only when it would squeeze the title. Headers without low-priority actions keep their layout.

- eda895d: `dialogs.create.submitText` and `dialogs.edit.submitText` in a `CrudConfig`: the label of the submit button of that dialog (`I18nText`). Default: the localized "Create" and "Save", as before.
- 926af04: The arrow of a row that opens in place (`expand`) is named by the record: "Details: Order 42", no longer "Details: Open Order 42". New `expand.rowLabel` sets that name; without it the arrow uses the title of the view dialog (also when the list has its own `onRowClick` or `rowHref`), then the `actionsConfig.rowLabelKey` field, then `name`, `title`, `label` or `description`. The `rowLabel` of `InfiniteList` and `DataTable` names only the row.
- 649d8b5: `ForgotPasswordForm` takes `defaultEmail`, the email the field starts with, and `submitLabel`, the text of the submit button (it stays while sending, beside the spinner).
- 04d491e: `AdminHeaderDefaultsProvider` takes `eyebrow`: the line above the title of every page-level `AdminHeader` and `DetailHeader`. A header's own `eyebrow` replaces it, `eyebrow={null}` hides it, and nested headers never repeat it. `DetailHeader` now takes `eyebrow` too.
- a0fe978: `list.createLabel` sets the text and the accessible name of a `ListPage`'s create button (an `I18nText`), on desktop, on phones and in the paginated table. `DataTable` takes the same as `addLabel`.
- 8dfcd02: An empty `ListPage` shows the create button under its texts, with the action, the text and the permission of the toolbar's button; `toolbar.showAdd: false` hides both. This is on by default in every list with `dialogs.create`; the paginated table's empty state, which already had an "Add item" button, now follows the same rules. `list.errorTitle` replaces the "Failed to load data" title of the error state (`errorTitle` in `InfiniteList` and `DataTable`).
- ff501ff: `footerContent` of `ListPage` and `InfiniteList` also takes a function that gets the selected rows, `({ selectedRows }) => ...`, for example to show the sum of the selection. A long content wraps inside the status bar instead of squeezing the text beside it.
- ac62ab6: A `ListPage` with no results now names the search term ("No results for “acme”") and offers "Clear search and filters", in the infinite list, the cards and the paginated table. It empties the search, returns the toolbar filters to their `defaultValue` and calls `onClearFilters` for the Filters panel. `InfiniteList` and `DataTable` take `emptyAction`, a button under the empty-state texts.
- 3c48055: `list.notice` in a `CrudConfig`: a component drawn full width between the list's toolbar and its rows, which does not scroll with them and takes no space while it returns `null`. The new `ListNotice` (`tone`, `icon`, `action`, the text as children) draws the strip in the colors of the status tones.
- fda1383: `ListDefaultsProvider` takes `toolbar`: how the toolbar of every `ListPage` looks (`actionsMenu`, `addPosition`, `showCounter`, `showRefresh`, `collapse`), under each list's own `list.toolbar`, which wins field by field. A nested provider now keeps the outer value of a prop it leaves out. New `toolbar.addPosition`: `'end'` puts the create button after refresh and the "⋯" menu on desktop, `'start'` (the default) keeps it before them. A field of `list.toolbar` or `actionsConfig.display` set to `undefined` keeps the app's default.
- 1c9b221: Mobile cards of an infinite list (`list.mobile: 'cards'`):

  - Every column with `meta.mobile: 'subtitle'` shows, in one line separated by a dot, the empty ones left out. Before, only the first did: a second `'subtitle'` column that was hidden now appears.
  - `actionsConfig.display.maxInlineMobile: 1` keeps the first row action visible on the card, and in a table row on a phone with `mode: 'auto'`; the others go to the "⋯" menu, and so do view and delete when there are others: a tap on the row already opens the record, and delete is too easy to hit. On the card, a visible action and the menu sit on a last line of their own, so they take no room from the title. Also in `ListDefaultsProvider`.
  - The arrow of a row that opens in place has a 44 px touch area on a card, which does not grow.

- bfd014d: - `ViewPortalDialog` and `dialogs.view.portal` take `footerActions`: the record's main actions in a fixed footer, at the right (on a phone, equal widths on one line while the labels fit, else on more lines). They are row actions (`visible`, `enabled`, `permission`, `confirmDialog`, `handler`), and the record is read again after one succeeds. No footer without an action to show, nor while a section is being edited. New type `PortalFooterAction`.
  - `headerConfig.badges`: up to three more badges in a line under the subtitle, in any dialog header and in `DetailHeader`. Every header badge accepts `className`.
- 37c8946: `variant='plain'` in `ContentPortal`, `AdminPortal`, `ViewPortalDialog` and `dialogs.view.portal`: only a text rail with its counters. No launcher grid, no "All sections" button, no colored icons. It opens on the first section the user may see, also when `value` names an unknown or a denied one.
- 236308c: New `'radio'` field type: one of a few options, all in sight. The options come from `loadField`, as in `relationship`, with `dependsOn` too, and the form keeps the option's own value (a number stays a number). It works in every form (`AdminForm`, the dialogs of a `CrudConfig`, the steps of a `wizard` field), and `inputs` of `ConfirmActionDialog` and `confirmDialog` also take `type: 'radio'`, with `options`.
- bd25596: `ResetPasswordForm` takes `submitLabel`, the text of the submit button (it stays while saving, beside the spinner), and `renderRules({ password, confirm })`, your password rules before the button, updated as the person types. The rules describe the password field for screen readers and replace the "minimum N characters" hint; `minLength` is still validated.
- 815c037: Default change in the rail layout of `AdminShell`: with `navigation.onSearch` set, Cmd/Ctrl+K runs it, as the search button already did, instead of opening the built-in command palette. An app that listened to the shortcut itself to open its search should drop that listener. Without `onSearch` the palette opens as before.

  The search button names the shortcut of the system: ⌘K on a Mac, Ctrl+K elsewhere. The message `telamonjs.shell.search` now takes `{shortcut}`; an app's own text for it keeps working.

- 31386db: `SignInForm`: `secondFactor.codeLength` (6 for TOTP) shows one box per digit over a single one-time-code input and sends the code by itself on the last digit. A paste ("123 456") fills the boxes; an incomplete code is not sent. The recovery code keeps its text field. Without `codeLength` the step has one field, as before.
- b89c455: `SignInForm`: `forgotPasswordPosition='label'` puts the "Forgot your password?" link at the right of the password label. Tab still goes from the password to the link, not the other way around. The default, `'below'`, is the current place.
- 83e0cda: Default change in the second-factor step of `SignInForm`: an error other than `secondFactor.invalidCode` (or `secondFactor.code` again) now goes back to the password, with `errorMessages[code]` or the usual message. Before, the form stayed on the code step. To stay on the step for a code your server throws for a wrong code, name it in `invalidCode`; there is no option to stay for the others.

  Also on that step:

  - It shows the identifier as typed, and "Back" now reads "Use another account" and empties the password. To keep the old text, set the message `telamonjs.auth.secondFactorBack`.
  - A refused code is never sent again, and only one request runs at a time. A failed request keeps the code, which may be sent again. When `onSuccess` or the navigation throws after the server accepted the sign-in, the code is spent: the field is emptied.
  - The caret of `InputOTP` blinks: the Tailwind preset now has the `caret-blink` animation (off with reduced motion).
  - A wrong code no longer shows `errorMessages.CredentialsSignin` ("wrong password"): it shows `errorMessages[invalidCode]` or "Invalid code".
  - New options: `title`, `errorMessage`, `recovery.errorMessage` and `lostAccess`.

- 295b348: `frame={false}` takes the border, the rounded corners and the card background off a `DataTable`: it goes edge to edge, with only the lines between rows. For one list, `list.frame: false` in the config; for the whole app, `<ListDefaultsProvider frame={false}>`. The default does not change.
- adca288: `<ListDefaultsProvider uppercaseHeaders={false}>` shows the column headers of every infinite list as they are written, like those of `DataTable`. The default does not change: uppercase.
- f9c698c: The `wizard` field type honours `visibleWhen` of the fields and sections of its steps, as `AdminForm` does: a hidden field is not rendered, does not block Next, and its value is left out of the review, `onExit`, `onEnter` and `onSubmit`. A step whose sections are all hidden is skipped and leaves the stepper. Before, `visibleWhen` was ignored in a wizard.

  In a wizard and in `AdminForm`, a value is now kept when two fields share its name and only one of them is hidden (two variants of a field); before, it was dropped from the submit.

### Patch Changes

- b80d9f8: `Combobox` (every `relationship` field): a label or placeholder longer than the field ends in an ellipsis. Before, it was cut with no sign of it.
- c574885: Dependency updates (Radix UI, TipTap, React Aria, Recharts, TanStack Virtual, DOMPurify), and the same versions in the app templates. An app that pins `@radix-ui/*` to exact versions should raise them to the ones in the template (for example `@radix-ui/react-dialog` 1.3.4): two copies of a Radix package do not share the stack of open layers. New monorepo apps start with `class-validator` 0.15.
- ec3e1aa: A toolbar filter whose neutral option has an empty label reads "All" when its status buttons collapse into a dropdown, instead of a blank trigger and a blank menu item.
- 216d1e9: `ContentPortal` (also `AdminPortal` and `defaultSection` of `ViewPortalDialog`): a controlled `value` that matches no tab shows the grid instead of an empty section, as `defaultValue` already did. The value is not changed, so the section opens when its tab arrives later.
- c230248: `AdminShell` rail: a change of the query alone (a list with `urlSync` writing its sort) no longer drops the area picked in the panel nor closes the overlay and the drawer. They reset when the pathname or the active menu item or area changes, so `/hub?tab=a` to `/hub?tab=b` still does when both are in the menu.
- cca4ce5: The `wizard` field type checks `minDate`/`maxDate` of date fields on Next, as `AdminForm` does on submit: a typed day outside the limits blocks the step with the library's message. Before, only the calendar disabled those days.
- 4ec2021: The `wizard` field type:

  - With `showReview: false`, "Finish" on the last step calls its `onSubmit`. Before, it crashed and nothing was sent.
  - It no longer renders a `<form>` inside the form (a hydration error), and Enter in one of its inputs does not submit the form around it.

## 1.74.1

### Patch Changes

- 9ff2f82: The "⋯" menu of a list's toolbar stays open on the first mouse click. Hover had just opened it, and the click closed it again; only a second click kept it open.

## 1.74.0

### Minor Changes

- 57c23dd: - The title function of a dialog (`dialogs.view.title`, `dialogs.edit.title`) and `list.reorder.getLabel` may return a `msg()`, as the header's title already could. The `load` of a `useUrlFilters` options filter may return items whose `label` is a `msg()`.
  - `BarChart` (and `BarChartLazy`) take `height='auto'`: with `layout='vertical'` the height follows the number of bars, from a minimum of 120px. The default stays 300.
  - A `?tab=` that names a tab the user may not see is replaced in the URL by the tab shown (the launcher, in a portal), without a history entry and keeping the other params. It covers `ContentTabs`, `AdminTabs`, `ContentPortal` and `AdminPortal` with a `permission` on the tab and `onValueChange={setTab}` straight from `useTabUrlSync`; a wrapped callback keeps the old behavior. While the `PermissionsProvider`'s checker denies everything (the session is loading) the link is left alone.

## 1.73.0

### Minor Changes

- 04a4abb: Rows that open in place: `expand` in `InfiniteList`, `DataTable` and `list.expand` of a `CrudConfig`. An arrow column opens the row and `expand.render` shows what goes under it, mounted only while the row is open, so a `useQuery` inside loads on demand. A click on the rest of the row keeps doing what it did.

  - `layout: 'content'` (default) is one block across the visible width of the table; `layout: 'rows'` returns the new `SubRow`s, aligned to the table's columns.
  - `mode: 'single'` keeps one row open; `expandedIds` and `onExpandedChange` control the open rows, from the URL for example; `canExpand` leaves out the rows with nothing to show.
  - On mobile cards the same content opens inside the card.
  - `DataTable`: `enableExpandableRows` and `expandableRowContent` keep working and are deprecated in favor of `expand`. Their arrow is now always the first column (after the checkbox; it used to come after the first data column in a table without selection), has a translated name and `aria-expanded`, and also works in the cards view.
  - On a list with `reorder`, `expand` is ignored with a development warning.

## 1.72.0

### Minor Changes

- 922a8ed: The actions of `DetailHeader` and `AdminHeader` no longer push the title out of the row. When they would leave it less than a readable width, those wrapped in `<HeaderAction priority="low">` move into a "⋯" menu and come back once there is room; the main action, at the default priority, stays visible. Actions that are plain nodes stay in the row and wrap onto another line when needed.
- e626a5d: An empty `ListPage` with an active filter of the Filters panel (`activeFilters`) now says "No results found" instead of inviting the user to add the first record. A filter on its default does not count, as with the toolbar filters: `useUrlFilters` marks those chips, and `ActiveFilterChip` has a new optional `isDefault` for the chips you build yourself.
- a9e1064: `FileUpload` without `uploadEndpoint` or `presigned` no longer says "Uploaded" for a file it never sent. A picked file now shows "Selected, not sent yet", with no progress bar and no check mark. `onChange` gets the same files at the same moment as before.

  The text under the drop zone is readable: MIME types show as extensions (`application/pdf` is "PDF"), a very large `maxSize` meant as "no limit" is left out, gigabytes show as GB, and long text wraps. The new `hint` prop replaces that text, and `hint={false}` hides it. `accept='*/*'` now accepts any file instead of rejecting every one.

- e4f01b0: A `float` field that is not focused shows the thousands separator of the locale: `1.500,5` in pt-BR, `1,500.5` in en. While focused, it shows the plain number and what the user types, as before. No decimals are dropped and the value never changes.

  A whole number from 1,000 to 999,999 is grouped only when the field sets `scale` to 0, 1 or 2. Without it, or with 3 or more, `1.500` means 1.5, so the field keeps showing `1500`. Tests that read a `float` field's text may need the separator.

- 3634a49: "Show on screen" in `HelpDrawer` reaches more of the page:

  - `showHelpTarget` no longer answers "hidden" for a visible button that opens something closed, such as the `ListPage` Filters button, a select, a "⋯" menu, or a tab that is not the open one.
  - The label stays left of the collapsed drawer instead of running under it.
  - New `helpTarget` on `TabToolbar.PeriodSelector`, `ExportMenu` and row actions (`ActionConfig`), and `export` in the list's `toolbar.helpTargets`. A row action's target points at the first row in view that has the action, or at that row's "⋯" button when the action is in the menu.
  - `ContentTabs` renders `TabItem.helpTarget` in the default variant too.
  - A target inside a scrolling box is scrolled into view when that box hides it.

  With `extraTab.search`, the drawer's header no longer repeats the search as a second button: a click on the search tab opens it and focuses its input.

- 45b55c0: The row actions stay in view when a list is wider than its box. In `ListPage`, `InfiniteList` and `DataTable` (reorderable lists included), the column built from the row actions is pinned to the right edge while the table scrolls sideways, with a thin line on its left while other columns are hidden behind it. Before, the buttons and the "⋯" menu could be past the right edge with nothing to show they existed.

  - A table that fits looks the same as before, and so do the cards on phones.
  - The column is not pinned when it takes more than half of the width, such as several inline buttons on a phone: the other columns could not be read.
  - A column of your own with the id `actions` is not pinned.

- 82442b4: New CSS variable `--rail-active` (HSL channels) for the bar next to the shown area in the `AdminShell` rail. It defaults to `--primary`; set it when your primary color is as dark as the rail and the bar disappears.
- 94ea57e: A menu item's badge can have its own link in the `AdminShell` rail panel: set `badgeHref` (for example, the list already filtered to what the badge counts) and, for screen readers, `badgeLabel`. The item keeps its own link. The default sidebar shows the badge as before, without the link.
- 1827fb6: `list.reorder` is now off while a filter of the Filters panel (`activeFilters`) hides rows, as it already was with a toolbar filter, so a partial order is no longer saved. The `within` filter stays allowed, named by its URL param or its API key, and `partial: true` still reorders under any filter. `disabled: false` no longer skips these checks. `ActiveFilterChip` has two new optional fields, filled by `useUrlFilters`: `apiKey`, and `isAll` for a filter's explicit "all", which hides no row.
- c81e126: New optional props, each replacing a local workaround:

  - `StatCard` `tone`: colors the card by status tone and wins over `color`, which is now optional.
  - `Progress` `tone` and `indicatorClassName`: color or style the bar itself.
  - `TabItem` `permission`: the tab shows only when the `PermissionsProvider` grants it, in `ContentTabs`, `AdminTabs`, `ContentPortal` and `AdminPortal`. A URL or default that names a denied tab opens the first tab left (the launcher, in a portal), and the denied content is never mounted.
  - `SemanticCard` `bodyClassName`: styles the div around the children.
  - `BarChart` `maxBarSize` and `tickFontSize`.
  - `AuditChangesViewer` `unredactKeys`: shows exact keys that the built-in redaction masks by accident, such as `tokensIn`. Every other key stays masked.

  `ContentTabs` with `onValueChange` but no `value` now changes tab in the default variant too, as the other variants already did.

### Patch Changes

- 931a33d: Audit diffs report what changed, field by field:

  - `computeDiff` (and `diff: true` of `createAuditInterceptor`) no longer reports a secret field that a form sent back as the mask (`'[REDACTED]'`), at any depth (`redactKeys` when you redact with your own list; the interceptor uses its `redact`), nor a nested object whose keys only came in another order.
  - `diff: 'deep'` in `createAuditInterceptor`, and `{ deep: true }` in `computeDiff` and `computeChanges`, report nested objects per changed key, by dotted path: `{ 'address.city': { old, new } }`. `redactPayload` masks a path when one of its keys is secret, also with `match: 'exact'`. The default shape does not change.
  - `AuditChangesViewer` keeps the before/after table when the server masked one of the changed fields (before, a single masked field turned the whole diff into a key/value list), and shows the server's mask as hidden.

- 9bf21bb: `<Button size="xs">` no longer has a fixed icon width, so a button with text fits its label. An icon-only button keeps its size.
- efb7400: A custom row action with the id `delete` now gets the row in its `handler`, like every other custom action. Only the standard delete (`actionsConfig.standard.delete`) gets the row's id.
- 549bb4d: An empty `color` field no longer looks like black was chosen. The text input is empty, the swatch is crossed out and announced as "No color chosen" (new message `telamonjs.form.colorEmpty`), and picking black from that state now sets the value. Before, a required color was refused on save although a color was on screen.
- 0880f78: The filter choices outside the button row now tell screen readers which one is on (`aria-pressed`), as the status buttons already did: the options of a filter dropdown (`TabToolbar.FilterSelect`, also what the status buttons become on a narrow row) and the `more` options in the Filters panel.
- 07534b4: The stats of dialog headers and of `DetailHeader` say what each value is: the label comes first, above the value in the cards and as "Type: Estimate" in the detail page badges (before: "Estimate Type"). Screen readers hear the same phrase. `label: ''` still shows the value alone.
- 934c56b: `display.maxInline` of the row actions now counts only the actions the row shows. An action hidden by `visible` used to take the place, so a row whose only action came second showed just the "⋯" menu. The menu's separator is also in the right place when some inline actions do not fit.
- 27c5b17: The cards that replace the table on phones (`MobileCard`) render a column's own `cell`, such as a status badge. Before, a column with an accessor always showed its raw value.

  - Inside `DataTable` and `ListPage` the cell gets the table's real context; used on its own, `MobileCard` gives it `row.original`, `getValue()` and `row.getValue(id)`. New optional `row` prop to pass the real row yourself.
  - A `cell` may return a block element.
  - A column with a `cell` and no `header`, such as one that holds a button, shows at the foot of the card without a label, instead of being dropped or labelled "Field 3". In the first two places it is still the title or subtitle. Pressing the button does not also open the card.
  - A nested `accessorKey` (`customer.name`) shows its value on the card.

- 228de22: On phones, the create, view and view-portal dialogs with `headerConfig` or `renderHeader` now have an accessible name (their `title`), as they already had on desktop. Screen readers announced them as an unnamed dialog.
- 5000334: On phones, a long dialog title takes up to two lines instead of being cut on the first one, in the CRUD dialogs, `DialogFrame`, `SplitDialogFrame` and `headerConfig` headers. The header actions and the close button stay in place. Desktop is unchanged.
- 112efe9: A late URL write (the debounced search of a `urlSync` `ListPage`, any `useUrlSync` setter) no longer brings back the previous tab. Writes from different components did not see each other while a navigation was loading, so the search put the old `?tab` back. A write now builds on the URL as it is at that moment, including a change made with `window.history`, and does nothing after the user moved to another page. When it interrupts a tab change that is still loading, it keeps that tab's history entry, so Back returns to the previous tab.
- Updated dependencies [931a33d]
- Updated dependencies [2036c09]
- Updated dependencies [84c5dea]
- Updated dependencies [1f37304]
- Updated dependencies [8839f8b]
  - @telamonjs/data@1.10.0

## 1.71.0

### Minor Changes

- 410be31: `FormField.scale`: the decimal places of a `float` field, which decide what a lone thousands separator means. In pt-BR, a typed `1.500` is 1500 with `scale: 2` and 1.5 with `scale: 3` or more. Without `scale` it is 1.5 again, as before 1.70.0: that version read it as 1500 in every field, so a value with three decimals typed with a dot (`1.025`) was stored a thousand times larger. `1.500,00` is still 1500 everywhere. Declare `scale: 2` in the money and percentage fields you write by hand.

## 1.70.0

### Minor Changes

- 187ea6a: `DialogDefaultsProvider` takes `headerActionsMode='append'`: a dialog's own header `actions` keep the default ones (a help button) next to them instead of replacing them; `actions: null` still hides everything. `TabToolbar.Select` and `TabToolbar.StatsPills` take `helpTarget`. In `HelpDrawer`, a link to the article already in the URL, clicked in the extra tab, goes back to "On this screen".
- 579cd87: `AdminShell` rail navigation: `navigation.logoHref` makes the logo a link (the top bar at every width, and the mobile drawer, which then shows the logo); `navigation.logoLabel` names it (default: `systemName` and the localized "Home").

### Patch Changes

- 70898e5: Dialog header `actions` line up with the close button, on desktop and on a phone, and a dialog no longer opens with the focus on them: it goes to the first field, as it does without header actions.
- a03de0b: The `float` field reads what is typed as the locale writes it: in pt-BR, `1.500` and `1.500,00` are 1500 (they were 1.5 and rejected), in en `1,500` is 1500. A separator that cannot be a thousands one stays decimal (`12.5`, `0.500`). Stored values are read as before.
- 8c01e6f: `HelpStatusList`: a long status label wraps instead of being cut on both sides.

## 1.69.2

### Patch Changes

- 46cc543: The `ListPage` toolbar (and any `TabToolbar collapse='auto'`) collapses when content reaches the row after the first render without the toolbar rendering again, such as a section header's action that waits for the session. Before, the row overflowed and cut its last control. The `AdminShell` top bar measures its `HeaderAction`s the same way.

## 1.69.1

### Patch Changes

- 25eaef6: A clickable `StatCard` (`onClick` or `href`) fills the height of its grid cell and centers its content, so cards with and without a subtitle line up in one row.

## 1.69.0

### Minor Changes

- d62abb8: `HelpDrawer` reads like a document. It has a sticky header with an icon tile (`HelpArticle.icon`), an `eyebrow` line, the title, and Search / Copy link / Open as page / Close icon buttons. Under the title, `sections` pills scroll to each part and mark the one being read. The `summary` is the 16 px lead. A sticky footer has "Was this helpful?" (new `onFeedback`, called once per article and session) and a date-only "Updated on". `extraTab` becomes a segmented control; with `extraTab.search` it is the help's search tab, opened by the header's Search button. Several articles for a key show as cards, and each card opens its article with a link back. An article with `parent` (dialog help) gets a "Part of the guide" banner and the eyebrow "Dialog · <parent>".

  New content primitives in `@telamonjs/ui/business` for writing articles (render your own markdown into them): `HelpSection`, `HelpSubheading`, `HelpSteps`, `HelpFieldCards` (Cards / Table, remembered), `HelpStatusList`, `HelpExample`, `HelpCallout`, `HelpFaq`, `HelpLinkChips`, `HelpLinkGrid`, `HelpParentBanner`, `HelpShortcuts`, `HelpInlineLink` and `HelpSearchResults` for the search tab, and `Kbd` in `@telamonjs/ui`.

  "Show on screen": `showHelpTarget(target)` (also from a `HelpSteps` step's `target` or `HelpShowOnScreen`) dims the page around `[data-help-target]` and collapses the drawer to a strip until a click, Esc or the timeout. `useHelpTarget(id)` marks an element. A `helpTarget` prop renders the attribute on `ListPage` filters and status options, `toolbar.helpTargets` (add, refresh, filters, search), `TabToolbar` controls, tabs (`TabItem`) and `StatCard`. `SheetContent` takes `showClose={false}`.

## 1.68.1

### Patch Changes

- `TooltipContent`, `HoverCardContent` and `DropdownMenuSubContent` render in a portal under `document.body`, like `PopoverContent` and `DropdownMenuContent` already did. A tooltip on a top-bar header action, inside an `overflow-hidden` row or card, or under the page header's chrome is no longer clipped or covered.

## 1.68.0

### Minor Changes

- - `TriageQueue`: action keys keep working after the shortcut list (`?`) is closed; the focus returns to the queue instead of `<body>`.
  - `DataTableActions`: a standard `view`/`edit`/`delete` action without `label` or `tooltip` is named with the library's translated message ("Delete", or "Delete <row>") instead of "delete item". New `rowLabelKey` in the actions config (`actionsConfig.rowLabelKey` in a `CrudConfig`) picks the row field that names the row; by default `name`, `title`, `label` or `description`. The overflow menu shows the translated name too.
  - `ImpersonationDialog` is built on `DialogFrame` with the rich dialog header (icon, title, description, `helpKey` header actions): the search stays on top, only the list scrolls, each option shows `description` on a muted second line with a check on the selected one, ↑/↓ move the selection and Enter on the selected user confirms, and the footer names the selected user. Long labels truncate instead of pushing the content past the frame. New optional props `icon`, `helpKey` and `size`.
  - `DialogContent`: its grid column no longer grows past the dialog, so long text in a dialog built directly on it truncates.
  - Rail layout: an area badge is centred on the icon's top-right corner and stays inside the button ("9", "42", "99+").
  - Shell logo: `logoUrl` is drawn up to the `--shell-logo-height` CSS variable (default 44px) and as wide as its slot, with `object-contain`, in the rail top bar, the sidebar header and the mobile drawer. Set the variable on a parent to change it.
  - A regression test pins a help drawer opened from a dialog and closed shortly after: the dialog stays open and the help param leaves the URL.

## 1.67.0

### Minor Changes

- 496d923: Page chrome: the page header and the toolbars under it now read as one band that sits above the content.

  - `AdminHeader` (both densities), the `AdminTabs` strip, `TabToolbar` and the `ListPage` toolbar (desktop, phone and the active-filter row) each keep one 1px bottom border, never a top one, so header and toolbar are separated by a single line.
  - Only the bottom edge of that band casts a soft shadow onto the content (tuned for dark mode): the header when there is no toolbar, else the last toolbar, also when the toolbar is the first child of a section's scrolling content. The parts carry `data-slot="page-header" | "page-tabs" | "page-toolbar"`.
  - Turn the shadow off for a full-bleed map or canvas with `<ShellPage chromeShadow={false}>`, or `data-chrome-shadow="off"` on any ancestor. The borders stay.
  - The `AdminHeader` docs no longer suggest `className="border-b-0"` under a toolbar: drop that override to get the separating line back.

  New `AdminHeaderDefaultsProvider`: `titleAddon={({ title, density, nested }) => ReactNode}` renders a control (e.g. "pin this page") right after the title of every page-level `AdminHeader` and `DetailHeader`, on the title's line. Nested headers (in a section, under `SectionProvider`, or in an embedded `ListPage` header) are skipped unless `includeNested`. A header's own `titleAddon` prop replaces the default; `titleAddon={null}` hides it.

## 1.66.0

### Minor Changes

- ebc585b: Help per dialog, a wider help drawer and articles that open as a page:

  - `helpKey?: string` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `DialogFrame`, `SplitDialogFrame`, the CrudConfig `dialogs.view|edit|create` entries and `DialogHeaderConfig` (the dialog's prop wins). It reaches `DialogDefaultsProvider` `headerActions` as `ctx.helpKey`, so an app-wide help button knows the dialog's topic.
  - `DialogFrame` and `SplitDialogFrame` render header actions in their default header: their own `actions?: ReactNode`, else the `DialogDefaultsProvider` default, asked with the new `mode: 'frame'`. `renderHeader` still owns the whole header.
  - `HelpDrawer` `size?: 'md' | 'lg' | 'xl'` (448, 576 or 672 px from `sm` up; default `'md'`, unchanged).
  - `HelpArticle.href?: string` shows an "Open as page" icon link next to the title.
  - `HelpArticle.content?: ReactNode`, a free-form body after the summary (not numbered, not muted); `steps` is now optional.
  - `HelpDrawer` opened over a modal dialog returns focus to where it was in the dialog when it closes (it fell to `<body>`).

## 1.65.0

### Minor Changes

- 91e366a: `QueueTabbedDashboard` toolbars follow the `TabToolbar` rules. The Real time and History rows are `collapse='auto'`: every control has one height, the search no longer squeezes to a sliver when the row is narrow (a side panel open), the History date range moves into "Filters" first, the status buttons (dots and counts, "All" last) become a dropdown labelled "Status", then the row wraps. The live indicator follows the locale. Status buttons now use `filter-button-<value>` test ids (were `status-filter-<value>` and `filter-<value>`).

  `TabToolbar` controls are 40 px tall on phones (below `md`) and 32 px from `md`, the same as a `ListPage` toolbar; the search uses 16 px text on phones, and a `FilterButtons` button carries `aria-pressed`.

## 1.64.0

### Minor Changes

- 3242509: `fmtText.number(v, opts?)` (with `Intl.NumberFormatOptions`) and `fmtText.dateTime(v, style?)` join the hook-free formatters, with the provider's locale and time zone. `TriageQueue` takes `autoFocus`, so its shortcuts work as soon as the first items arrive. `HelpDrawer`'s `getArticles`/`getArticle` may return a Promise: a skeleton shows while it resolves, an error line if it fails, and the articles reload after an async `onRead`/`onUnread`. `AdminHeader` adds `eyebrow` (a line above the title) and `density='compact'` (one slim row for a section header above a toolbar). `SemanticField` takes `href` and `permission` (the value becomes a `RecordLink`) and any node as `value`. The i18n guide documents what `@telamonjs/ui/i18n` offers in Server Components (`msg`, `fmtText`, the messages), now pinned by a test.
- 75e31a0: Master-detail and empty-state gaps: `FlatTable` and `InfiniteList` take `isRowSelected(row)` to mark the open record's row (`aria-selected`, `data-state="selected"`, selected background); `list.emptyDescriptionReadOnly` is the empty-state text for users who can't create, while `emptyDescription` stays the one for users who can; a toolbar filter on its `defaultValue` no longer counts as filtered, so an empty list opened on it shows its own empty texts instead of "No results found"; `DetailCard` without `icon` renders no placeholder circle.
- 747d8a3: `AdminShell` top bar fits narrow screens: below `sm` the rail layout's search becomes an icon button, and the new `HeaderAction` (for each item of `headerActions`) drops its label to the icon below `sm` (kept as `aria-label` and tooltip) and, with `priority='low'`, moves into a "⋯" menu while the bar does not fit. A collapsing ListPage toolbar now measures the row after the counter, Export and Refresh left it, so it no longer turns the status buttons into a dropdown when the row already fits.
- 94e41b9: A `ListPage` or `TabToolbar collapse='auto'` row that still does not fit after its Filters stage no longer scrolls or squeezes its controls: it collapses in stages, each only while the row still does not fit. A `ListPage` moves its counter, Export and Refresh into the "⋯" menu, then status buttons (`TabToolbar.FilterButtons`) become one dropdown that keeps dots and counts, and as a last resort the row wraps onto a second line. Children never shrink below their content, and the row measures itself again when its content grows (counts that load). `onCollapsedChange` now also receives the stage (`TabToolbarCollapseStage`), mirrored in `data-collapsed`; `FilterButtons` takes a `label`.

  Status-button `counts` may give the "no filter" option its own count (its value as a key, e.g. `{ all: 40, OPEN: 12 }`) for statuses that overlap, instead of the sum. `withScope` now sends the scope filters to every toolbar filter's `counts`, as it does to `queryFn`. A `dateRange` URL filter takes `apiValue: 'utcDay'` for date-only values stored at midnight UTC. A single custom bulk action is shown as a button instead of alone in the "more" menu.

## 1.63.0

### Minor Changes

- 50fb748: A `ListPage` toolbar no longer hides Refresh, Add or Export off the right edge on a desktop width where the row does not fit (a side panel open): its `select` filters move into the Filters panel (the badge counts the ones in use) while search, status buttons and actions stay. `list.toolbar.collapse: false` keeps the old sideways scroll. `TabToolbar` adds `onCollapsedChange`, and finds `TabToolbar.Secondary` inside fragments.

## 1.62.0

### Minor Changes

- ca8e57d: A `date` form field takes `civil: true`: its value is the day as `'YYYY-MM-DD'`, read from a `YYYY-MM-DD`, a midnight-UTC instant or a `Date` and handed to the schema and `onSubmit` as `'YYYY-MM-DD'`, typed or untouched, so no time zone moves a due date or a birth date. Fields without it keep today's value.
- 80c9637: `defineStatus({ field, labels, tones })` returns the status buttons (`filter`), the column `cell` and the dialog header `badge` from one tone map, so a status has the same color in the toolbar, the list and the dialog without the code generator.
- 80c9637: A toolbar filter takes `counts: (params) => Promise<Record<string, number>>`: the list calls it with its search and filters minus that filter's own key and shows each button's count, the "All" button getting the sum. No more per-page counts query to keep in sync with the filters.
- 7343287: New `FlatTable`: a plain table without paging for lists the app builds itself (an import preview, a record's items), with `ReportTable`'s columns, a sticky header, a row click that works from the keyboard and the `EmptyState` when there are no rows.
- ca8e57d: `fmtText.date`, `fmtText.civilDate` and `fmtText.currency` (`@telamonjs/ui/i18n`) format a value for an `I18nText` slot without a hook: a config's stat value or description shows the date, the date-only day or the money in the provider's locale, time zone and currency, like `useFormat()` does in a component.
- 80c9637: `ListDefaultsProvider` sets how row actions show in every list of the app (`actionsDisplay={{ mode: 'auto', maxInline: 1 }}`: one action on the row, the rest in the "..." menu). A config's own `actionsConfig.display` still wins; without the provider nothing changes.
- 80c9637: `list.rowHref` (and the `rowHref` prop of `DataTable` and `InfiniteList`) turns a row into a link to the record's page: Ctrl/Cmd + click and a middle click open a new tab, Enter follows it, and screen readers find a real link.
- 7343287: New `RecordLink` (`href`, `permission?`): a text link to a record, for a name in a list cell or a number in prose. It renders plain text when the `PermissionsProvider` checker denies `permission`.
- 7343287: `StatCard` takes `href` and `permission`: the card renders as a real link (Ctrl/Cmd+click and middle click open a new tab, keyboard focus), and when the `PermissionsProvider` checker denies `permission` it renders as a plain card. A KPI that opens a filtered list no longer needs a wrapper link.
- 540fc3f: `<TabToolbar collapse='auto'>` stops a crowded toolbar from scrolling: when the row does not fit, at any width, the controls wrapped in `TabToolbar.Secondary` move into a "Filters (n)" popover while search, status buttons and actions stay. `TabToolbar.StatsPills` now has the height of the other toolbar controls.
- ca8e57d: `useUrlFilters` date ranges take `apiValue: 'instant'`, which hands the API the start of the first day and the end of the last day in the user's time zone as ISO instants, and `presets` (`'today'`, `'yesterday'`, `'last7Days'`, `'last30Days'`, `'thisMonth'`, `'lastMonth'`, `'last3Months'`), shortcuts computed in that time zone. The URL keeps `YYYY-MM-DD` and ranges without them work as before.
- 18f2f29: `useUrlState(param, { parse, serialize?, default, history? })` keeps one value of a work screen's toolbar in the URL (invalid values fall back to the default, the default stays out of the URL), and `TabToolbar.Search` takes `urlParam` (with `debounceMs`) to keep a search there. Two `useUrlSync` writes in the same tick no longer overwrite each other.

### Patch Changes

- 80c9637: The empty list's "Add item" button follows the active locale instead of always showing Portuguese, and `EmptyState` accepts `msg()` in `title`, `description` and `action.label`.
- 18f2f29: The rail layout keeps the heading of an area's first group: `filterMenuByPermission` no longer drops a titled separator at the start of a menu (untitled leading, trailing and doubled separators still go). The desktop rail area buttons get `data-testid="rail-area-<id>"`, and the rail badges' text is 11 px.

## 1.61.0

### Minor Changes

- A reorderable `ListPage` keeps its own toolbar: the toolbar filters (status buttons and their counts), the counter and `showAdd` stay, and the table brings no toolbar, column sorts or pager of its own while every row fits on the page. `list.reorder.partial` (and `DataTable` `reorder.partial`): `onReorder` gets the rows on screen only and the server keeps the hidden ones in place, so a filter, a search or a partial page leave dragging on.

## 1.60.0

### Minor Changes

- Reorderable rows. `DataTable` takes `reorder: { onReorder, getLabel?, disabled? }`: a drag handle per row (mouse or touch), the arrow keys on a focused handle, and "Move up"/"Move down" in the row menu, each move announced and saved optimistically. Dragging turns itself off, with the reason on the handles, while a search, a column filter, a column sort or a partial server page means the rows are not the whole order. `ListPage` takes `list.reorder: { onReorder, getLabel?, permission?, within?, disabled? }`: the paginated table, handles only for whoever has the permission, off while another toolbar filter or rows past the page hide part of the order, and a refetch after each save.

## 1.59.0

### Minor Changes

- `SortableList`: a list the user reorders by dragging an item's handle (mouse or touch) or, with the handle focused, with the up and down arrow keys. Each move is announced and saved through `onReorder(ids)` optimistically; a rejection puts the order back and toasts the error. `renderItem` gets the handle plus `moveUp`/`moveDown` for buttons of your own, and `disabled` takes the reason shown on the handles.

## 1.58.0

### Minor Changes

- `Alert` takes `variant='warning'`: amber in light and dark (border, background, text and the icon), for something that needs attention but is not an error. It renders `role='status'`, announced without interrupting; `default` and `destructive` stay `role='alert'`, and a `role` you pass wins.

## 1.57.0

### Minor Changes

- `maskType: 'cpfCnpj'` on a `masked` field: a CPF mask up to 11 digits that switches to the CNPJ mask at the 12th, for a field that takes either a person or a company (as `tel` switches between landline and mobile). A saved value of digits only shows formatted.

## 1.56.0

### Minor Changes

- `TriageQueue` takes `fill`: the queue takes its parent's height and the focused item the height left between the counter and the actions, so a `renderItem` with `h-full` (a document preview beside a decision form) fills it instead of a fixed height. The item and the side list scroll on their own; on small screens the side list stays short above the item.

## 1.55.2

### Patch Changes

- `@telamonjs/cli` `generate module`: the select of a `ref` searches the parent list as the user types (it sends `search` to the parent's list) instead of offering only the first 100 parents, and a saved parent outside the returned page still shows its label (fetched with `getById`; parents written by the generator only). The Filters panel's ref filters search the same way. Regenerate to get it.

  `@telamonjs/ui` `FormField.loadField` is typed as what the select calls: `(search?, id?, dependsOn?) => Promise<IOption[]>`. A loader that ignores the arguments still fits.

## 1.55.1

### Patch Changes

- An `actionsConfig` with no action enabled (view, edit and delete off or absent, no custom actions) no longer draws an empty actions column, with or without `hideLoneView`.

## 1.55.0

### Minor Changes

- Clickable rows and mobile cards are reachable from the keyboard: in the tab order, Enter or Space does what the click does, and keys on controls inside the row keep their meaning. `rowLabel` (DataTable, InfiniteList, VirtualDataTable) names the row; ListPage names it "Open <view title>" when the view title is per item. New `actionsConfig.hideLoneView` leaves out a view that is a row's only action; ListPage turns it on when the row click opens `dialogs.view` (`false` keeps it), and drops the empty actions column.

## 1.54.0

### Minor Changes

- 63a7969: A tab of `AdminTabs` taller than the screen scrolls inside its panel, so the header (`DetailHeader`, `AdminHeader`) and the tab strip stay on screen; before, the whole page scrolled them away. A list with its own scroller still scrolls once. `ContentTabs` with `fillHeight` scrolls the panel too, where it used to clip what did not fit.

## 1.53.0

### Minor Changes

- a4bb2ae: `TabToolbar.Select` takes `aria-label`, so a dropdown without a visible label gets an accessible name (the trigger shows only the value). `TabToolbar.PeriodSelector` takes `aria-label` for its group, and marks the chosen period with `aria-pressed`. The pt-BR kanban texts say "cartão" instead of "card", and an empty column says "Nada nesta coluna".

## 1.52.0

### Minor Changes

- 7af2686: `RichTextEditor`, `RichTextEditorLazy` and `RichTextEditorProps` are exported from the root, for a rich text editor outside a form field.

## 1.51.0

### Minor Changes

- 3e4f545: Admin screens fit a phone (below 768px) out of the box; desktop is unchanged.

  - Dialogs fill the screen: create, edit and view (including the ListPage row-click view dialog), `DialogFrame` and `SplitDialogFrame`. The header with the title and a 40px close button never scrolls, the footer stays at the bottom, and the iOS safe areas are respected, so the title no longer hides under Safari's toolbar. `forceDesktopMode` still keeps a centered dialog.
  - A `headerConfig` header shows the record (title, subtitle, badge) first and its stats as a compact strip that fits the width.
  - Dialog footers fit one row: the view dialog shows a trash icon (labelled with the full delete text) and a full-width Edit, without Close; create/edit forms drop Cancel and the submit button takes the row. The header close button closes.
  - The ListPage toolbar is two rows: search plus a Filters button (with the active count) that opens a sheet with every non-status filter, then the status buttons, icon-only Export and Refresh, and the create button with its label.
  - `AdminHeader` is one line: no description, no fullscreen toggle.
  - Mobile cards (`list.mobile: 'cards'`) are more compact, and a column with the new `meta.mobile: 'badge'` shows its status in the card's top row.

## 1.50.0

### Minor Changes

- 0a8939b: `FileUpload` gains a `presigned` prop: direct-to-storage multipart uploads (S3-style presigned part URLs). Each file goes in parts straight to the bucket with `XMLHttpRequest`, with a progress bar that follows the bytes, retries with backoff and a fresh URL on network errors, timeouts, 5xx, 408 and 429, a wait while the browser is offline, and an abort (plus `abortUpload`) when the file is removed, the component unmounts or the upload finally fails. New types `PresignedUpload`, `PresignedUploadSession` and `PresignedUploadPart`. The `Progress` primitive now passes `value` to its root, so the bar exposes `aria-valuenow`.

## 1.49.0

### Minor Changes

- 5c96d54: `SignagePanel` and `KioskLayout` in `@telamonjs/ui/business`: two full-screen, shell-less components. `SignagePanel` is a call display for a TV: the current call huge in a polite live region, earlier calls beside it (`historySize`, default 5), an offline banner (`connected={false}`), an optional `HH:mm` clock, and a `chime` played on each new `current.id`, with a "Tap to enable sound" button whenever the browser blocks audio. `KioskLayout` wraps a touch kiosk: larger text, no selection or context menu, 64px touch targets for buttons and links, and `onIdle` after `idleTimeoutSeconds` without input. New i18n keys `business.signage.*` in en, pt-BR and es.

## 1.48.0

### Minor Changes

- 104a79d: `ElapsedTime` and `Countdown` in `@telamonjs/ui/business`: live time displays on one shared page clock. `ElapsedTime` is a pill with the time since `since` ("7 min", "1 h 05", "2 d 3 h"), colored by `thresholds`. `Countdown` ticks to `until` (`mm:ss`, `h:mm:ss`), calls `onExpire` once per `until`, and announces only milestones (whole minutes, 30 s, 10 s, expiry) in a polite live region.

## 1.47.0

### Minor Changes

- 889e336: Lists on phones.

  - An infinite list whose container has no height limit no longer fetches page after page on its own until the last one: it loads the next page only when its end is near the screen. In development, a list without a height limit logs one warning.
  - `mobileFill` on `AdminPortal`/`ContentPortal`: the open section now scrolls by itself below `md`, so a section with a report, a dashboard or a form scrolls while a `ListPage` stays bounded and scrolls in its own container. Remove any per-panel scroll wrapper you added for this. `ListPage` also fills a flex-column parent in WebKit.
  - New `list.mobile: 'cards'`: below 768px an infinite list renders each row as a card. Use `cardComponent` (now also honoured by infinite lists) or let the card be built from the columns' new `meta.mobile` (`'title' | 'subtitle' | 'detail' | false`). A tap does what a row click does, row actions go to the card's "..." menu and bulk selection keeps a checkbox per card. Opt-in; desktop unchanged.
  - Form grids of 3 or more columns show two columns between 640 and 767px instead of N cramped ones; from 768px up they are unchanged.

## 1.46.0

### Minor Changes

- 46d075c: Rail navigation: an opt-in `layout: 'columns'` for `AdminNavigation`. On desktop the rail runs the full height, the logo sits above the area panel, and the collapsed panel stays as a 64px column of item icons (tooltips, badges, the expand button) instead of opening as an overlay; the footer's start block follows the columns. `footerStart` also accepts a function that receives `{ collapsed }`. The default `'bar'` layout is unchanged.

## 1.45.2

### Patch Changes

- 0a0d77a: Popovers no longer freeze the page on touch devices. A tap no longer counts as a hover (it used to open hover
  popovers with no click), and popovers inside a `Dialog` or `Sheet` stay non-modal, so nothing outside them stops
  responding. A mouse hover still opens hover popovers before any click, and lists inside dialogs keep scrolling
  by touch and by wheel.

## 1.45.1

### Patch Changes

- a730093: Bulk actions: a `handler` may resolve `{ cancelled: true }` (the user dismissed a dialog the handler opened). It closes quietly: no toast, no list refresh, and the selection stays.

## 1.45.0

### Minor Changes

- ec66635: `ReadinessChecklist`: `ReadinessItem.canMarkNotUsed` decides per item where "Not used" shows (`true` in any status but `notUsed` / `notApplicable`, a passing item too; `false` never; unset keeps the failing/unknown rule), and `countOptional` counts optional items in the percentage and in "N of M" like any other check. Without them the output is unchanged.

  `HelpDrawer`: `searchable` adds a search box over the "On this screen" articles (by title, case- and accent-insensitive); `HelpArticle.readAt` shows "Read on <date>" and, with the new `onUnread`, "Mark as unread" instead of "Mark as read"; new article sections `before` ("Before you start"), `troubleshooting` ("If something goes wrong") and `media` (a video as an external link); a step's `title` is now optional. The new `getArticle(id)` is tried before `getArticles(key)` and shows that article alone, and turns on "Copy link" on each article (the current URL with the param set to the article id, inline confirmation, a read-only field when the clipboard is unavailable). Without the new props the output is unchanged.

## 1.44.0

### Minor Changes

- 18c851a: New `ReadinessChecklist` in `@telamonjs/ui/business`: a verified go-live checklist grouped by area, with a percentage over the checks that count (not used, not applicable and optional checks are left out), "N of M", failing and blocking checks first, relative check times, estimated minutes and optional "not used" / "count again" actions.

  `DetailAlert` gains `items` (a short list of `{ id, title, href? }`, links when `href` is set) and `max` (default 3, then "and N more"); with `items` the alert has `role="status"`, so it works as a blocking-items banner at the top of a page. New type `DetailAlertItem` in `@telamonjs/ui/detail`. Without `items` the alert renders as before.

  New `ReleaseNotesToast` and `ReleaseNotesList` in `@telamonjs/ui/business`. The toast is a small non-modal notice in the bottom corner when there are entries dated after `seenAt`: it waits while any dialog is open, shows at most once per browser session (`storageKey` in sessionStorage), closes with Esc, and calls `onDismiss` ("Later", X, Esc) or `onOpen`. The list groups entries by day without time-zone shift, with a badge per kind, "New" on unseen entries and links.

  New `useActiveNavigation()` in `@telamonjs/ui`: `{ areaId?, href? }`, the rail layout's active area and item by the rule the rail uses (respecting `navigation.activeAreaId` / `activeHref`), provided to the shell's content and `headerActions`; `{}` outside the rail layout. The default `AdminShell` output is unchanged. New `HelpDrawer` in `@telamonjs/ui/business`: a right-side drawer opened by a URL param (`param`, default `'help'`; closing removes it) with the articles `getArticles(key)` returns under "On this screen", an optional `extraTab`, structured articles (summary, steps, tips, related links, review day) and `onRead` for "Mark as read". `SheetDescription` is now exported from `@telamonjs/ui`.

## 1.43.1

### Patch Changes

- e06831b: A row action confirmed through a dialog (the standard delete of `ListPage` included) that fails now shows its error message inside the dialog, which stays open for a retry or cancel, instead of only in a toast.

## 1.43.0

### Minor Changes

- 2b9a1dd: Bulk actions gain three optional fields. `permission` hides an action the list's checker denies (the same rule as row actions). `preview` resolves a summary and the rows to skip, each with a reason, and opens a Confirm / Cancel dialog before the batch runs; skipped rows never reach `handler`, and `rowLabel` names them. `undo` adds an "Undo" button to the success toast, called with the `batchId` the handler returns and the rows that ran; the list refetches after the run and after the undo. `handler` may now resolve `{ message?, batchId? }` too. New type: `BulkActionPreview`. Existing bulk actions behave as before.

## 1.42.0

### Minor Changes

- f520056: New `TriageQueue` in `@telamonjs/ui/business`: a keyboard-driven review queue with one item in focus, one key per decision (also a button), optimistic removal that rolls back with a toast when the action rejects, undo of the last decision (`Z` or `Ctrl`/`Cmd`+`Z`), a shortcuts help (`?`), an "N of M" counter, a polite live region and refetch reconciliation.

## 1.41.0

### Minor Changes

- 04085d9: Rail navigation: `navigation.activeHref` names the active item when the URL does not, `navigation.onSearch` lets the top bar's search button run the app's own search (Cmd/Ctrl+K still opens the palette), and a link in `panelTop` closes the overlay and the drawer. New `SectionProvider`: a page that is one section gets the compact `AdminHeader` and the list-toolbar actions without a one-tab `AdminTabs`.

## 1.40.1

### Patch Changes

- 3f2fb72: Rail navigation: an item `href` with a query (`/hub?tab=a`) is active only when the URL carries those params, so sections of one page that differ by `?tab` no longer share or lose the highlight. Without them, the first such item of the path is active.

## 1.40.0

### Minor Changes

- 77745cd: `AdminShell` gets an opt-in `navigation={{ mode: 'rail', areas }}` layout: an icon rail of areas (tooltips, tone badges, Alt+1..9), a collapsible area panel with a Work / Configure switch (Ctrl+B, saved in `localStorage`, an overlay while collapsed), a top bar with the logo, search and `headerActions`, an optional footer, and a drawer below `lg`. The rail colors come from `--rail-background` / `--rail-foreground`. New types `AdminNavigation` and `NavigationArea`; `MenuItem` gets an optional `badgeTone` (`'warning' | 'info'`), used by the rail panel. Without `navigation` the shell renders exactly as before.

## 1.39.3

### Patch Changes

- 8dcc830: A cleared `float` field emits `null` (like `number`) instead of `0`, so an optional decimal is no longer saved as zero. The deferred URL cleanup after a dialog closes no longer runs when the app navigated to another route during the close delay.

## 1.39.2

### Patch Changes

- 934e80a: ListPage: infinite scroll now honors `query.refetchInterval` and `query.options.refetchIntervalInBackground`, as the paginated table already did.

## 1.39.1

### Patch Changes

- afcc25f: `AdminPortal`/`ContentPortal` and the stat and quick-action cards fall back to blue for a color outside the card palette. Before this, a section color from an untyped config, such as `teal`, threw "Cannot read properties of undefined" and took the page down.

## 1.39.0

### Minor Changes

- 59cec9c: - `list.onRowClick` receives `{ setParams }` (from `useUrlSync`) as its second argument, so a config can open its own URL param without a hook: `(row, { setParams }) => setParams({ order: row.id })`.
  - `TabToolbar.StatsPills`: `value` takes a text (`'2 h 08 min'`), shown as is, and a pill takes a `title` tooltip. Numbers are still formatted for the locale.

## 1.38.0

### Minor Changes

- 990f476: `ListConfig.onRowClick(row)` replaces what a row click does, which by default opens `dialogs.view`, for example to open an app's own dialog behind its own URL param. The row actions and the detail link keep working. Without it nothing changes.

## 1.37.0

### Minor Changes

- 2ccdd6f: `AdminHeader` goes compact inside an `AdminTabs` or `AdminPortal` section: the tab or rail label already names the page, so the icon, title, description, badges and fullscreen button are not drawn. Its `actions` (and `status`) move into the toolbar of the `ListPage` whose `header` holds it, beside the counter and refresh (infinite and paginated modes), or else render alone in a slim right-aligned row; with no actions it renders nothing, so a page's inner tabs sit right below the hub's tab strip. The new `inSection` prop (`'compact'` by default, or `'full'`) keeps the full header. Outside a section nothing changes.

  `TabItem` takes an optional `description`, shown as the tab's tooltip; an `AdminPortal`/`ContentPortal` item's `description` is now also the rail tooltip.

### Patch Changes

- 7c2f91c: `PermissionMatrix`: the level select keeps a minimum width and shows the full level as its title, so a matrix with many role columns no longer cuts the label.

## 1.36.0

### Minor Changes

- d433575: `PermissionMatrix` can scope a granted permission to a level: pass the catalog in `levels`, the values each permission accepts in `PermissionMatrixPermission.levels`, the current one through `level` and save with `onLevelChange` (optimistic, busy, rollback and toast on rejection, like `onToggle`). Granted cells of a leveled permission show a small select of its allowed levels, or the level as text when read-only. New type `PermissionMatrixLevel`. Matrices without `levels` are unchanged.

## 1.35.0

### Minor Changes

- bf45089: `ScrollArea` takes `orientation="vertical"` for vertical lists: the content box becomes a block with `min-width: 0`, so items can `truncate` instead of widening the list and scrolling sideways. The default (`"both"`) keeps Radix's table layout.

## 1.34.0

### Minor Changes

- ca7723c: `KanbanBoard` gets `variant="flush"` for full-bleed work screens: borderless columns side by side (separated by a border, on a muted background), a board that fills its container's height (`className="h-full"`), a card list per column that scrolls to the bottom, and a sticky column header with a thin strip in `column.color`. The default `variant="card"` is unchanged.

## 1.33.0

### Minor Changes

- c44cbda: `Tabs` gets a pill look: `<TabsList variant="pill" size="sm">` renders loose rounded tabs with no background bar (the active one in a light primary tone), and the triggers inherit it. `TabsTrigger` takes `count` (a small badge next to the label, read as part of the tab's name; `0` renders) and `highlight` (emphasizes that count). The default variant is unchanged.

## 1.32.0

### Minor Changes

- 479a290: `useTabUrlSync` accepts `defaultTab` together with `allowNone: true`: a URL without `?tab` (or with an unknown one) opens that tab, and the no-tab stage (a portal's "All sections" launcher) is written and read as `?tab=all`, so `setTab(null)` no longer bounces back to the default. `all` is reserved as a tab value in this mode. Without `defaultTab`, `allowNone` behaves exactly as before.

## 1.31.0

### Minor Changes

- c968d73: `notify` is exported from the root: sonner's `toast`, the same one the library's own toasts use, shown by the `Sonner` toaster apps mount (`notify.success('Saved')`, `notify.error('Failed', { description })`). The root `toast` and `Toaster` (the shadcn toast, which only shows under its own `Toaster`) are deprecated in favor of `notify` and `Sonner`; they keep working. The stop-impersonation notice now shows under `Sonner` too.

## 1.30.0

### Minor Changes

- 28ca2aa: `KanbanBoard` covers pipeline boards. Cards can be any object with an `id`, drawn by `renderCard`; the column header can show a sum of a numeric field (`columnSummary`, money in integer cents or a number), with server figures for paginated columns (`column.total`), or be replaced with `renderColumnHeader`. An `onCardMove` that returns a promise moves the card optimistically, marks it pending and puts it back if the promise rejects; `confirmOnDrop` can cancel a move before it runs. Columns can refuse drags (`draggable: false`) or drops (`droppable: false`) and page their cards with a "Load more" button (`hasMore` + `onLoadMore`). Cards also move with the keyboard, with screen-reader announcements in the active locale, and each column scrolls on its own. Existing boards keep working unchanged.

## 1.29.0

### Minor Changes

- 30a2fcb: - New `DetailHeader` (and `DetailHeaderProps`): the one-line header of a record's page, the height of `AdminHeader` and drawn by it, from a `DialogHeaderConfig` and the record. Icon, title and the subtitle under it; the status (`badge`) as a toned `StatusBadge` and each `stats` item as a compact badge ("2 pets", with `value`, `hidden` and `href` resolved as in the dialogs) right after the title, wrapping under it on narrow screens; at the right, always in this order, `config.actions`, the `actions` prop and the maximize button (the `ShellPage` fullscreen, `maximizable`, default on).
  - `AdminHeader` gains `badges` (rendered after the title) and its `description` also takes any ReactNode.

## 1.28.0

### Minor Changes

- b556405: - New `CrudEditDialog`: the edit dialog a `CrudConfig` declares, standalone. It takes the config and wires it as `ListPage` does (form sections, validation, `dialogs.edit` title, header, size and locked fields, `mutations.getForEdit` and `mutations.update`), so a detail page that passes the module's final config follows every customization of it. `ListPage` now opens its edit dialog through it.
  - Fix: `form.useTabs` is honored. It was declared and documented but never read; the edit and create dialogs now use `dialogs.edit.useTabs ?? form.useTabs` (and `dialogs.create.useTabs ?? form.useTabs`).
  - Fix: `EditDialog` no longer renders a function `title` as a React child while the record loads (a deep link to `?edit=<id>` has no list row). It shows the loading text until the record is there, then calls the function, as `ViewDialog` already did.

## 1.27.0

### Minor Changes

- fd6c10e: Forms with two or more stacked sections now show each section's `label` as a heading (`h3`, naming the
  section's group), with its `icon` beside it and its `description` under it; a single section stays
  untitled, since the dialog or page title names it. `FormSection.icon` accepts a Lucide icon name
  (`'MapPin'`), resolved like the dialog header icons, and tabs (`useTabs`) use it instead of the generic
  icon. Default placeholders keep acronyms and only lowercase the label's first letter: "Digite CEP",
  "Digite nome curto", "Digite e-mail do contato" (text, textarea, multiselect and the column filter
  search). The currency field now honors its `placeholder`.
- 98be0ab: - `DetailCard` gets `layout` (the label/value arrangement of every field) and `hideEmpty` (leaves out the fields valued `null`, `undefined` or `''`; `false` and `0` stay). `DetailField`'s `layout` gets `'vertical'`: the label above the value.
  - `DialogHeaderContent` accepts an entity interface as is (no `Record<string, unknown>` constraint), so a detail page can render its record with the dialogs' header.
  - New library message `telamonjs.common.openRecord` ("Open record").
  - Fix: `DataTableActions` no longer shows the "..." trigger when every menu action of the row is hidden by `visible` (it opened an empty menu).
  - Fix: `EditDialog` no longer passes `id` in the values of `onSubmitValues`, inside or outside `ListPage`: a whitelisted PATCH body refused it. The record's id now comes as the second argument, `onSubmitValues(values, { id })`. A standalone `EditDialog` that read `values.id` must read it from that argument (or from its own `id` prop).

## 1.26.0

### Minor Changes

- 1b05c5b: One status color everywhere: `StatusBadge` takes a `tone` (`StatusTone`: `neutral`, `info`, `success`,
  `warning`, `danger`), `STATUS_TONE_DOT` gives a filter button's dot class in the same hue, and the dialog
  header badge takes `tones` (or `getTone`) to render that `StatusBadge` instead of a variant badge, so a
  success value is green in the list and in the header (a value without a tone is neutral; `variants` works as
  before). Lists get `list.emptyIcon` (a Lucide icon name) for the empty state, in `ListPage`, `DataTable` and
  `InfiniteList`.

## 1.25.0

### Minor Changes

- ad32d18: Auth forms: `SignInForm` takes an optional `secondFactor` prop, a one-time-code step for apps whose credentials provider asks for a TOTP code (with a wrong-code message and optional recovery codes). New `ResetPasswordForm`, the page a reset link lands on: the new password twice, a minimum length, a success state and messages for invalid or expired links. Default messages in every locale.

## 1.24.0

### Minor Changes

- 7b43150: `useFormat().civilDate(value, style?)` formats a date-only value (a `Date`, `YYYY-MM-DD` or an ISO string at midnight UTC) as the stored calendar day, with no time zone applied. `StatusBadge` `label` now accepts an `I18nText` (a literal or a `msg()` ref).
- 05eafb3: Toolbar filter buttons can show a row count and the "All" option as the last button: `ToolbarFilterOption.count`, `ToolbarFilterConfig.showAll` (also `showAll` and `count` on `TabToolbar.FilterButtons`). `ToolbarConfig.showAdd: false` hides the toolbar's "New" button when the page has its own primary action.

## 1.23.0

### Minor Changes

- 2fac5a1: `QueryBuilder` is now public (`@telamonjs/ui`): a controlled rule editor whose value is a plain, serializable tree of groups (`combinator: 'and' | 'or'`) holding rules and subgroups, with `maxDepth` to cap nesting. New types: `QueryBuilderProps`, `QueryBuilderGroup`, `QueryBuilderRule`, `QueryBuilderValue`, `QueryBuilderOperator`. The list toolbar's advanced filter keeps its flat group and its Prisma `where`; its "Clear all" now also empties the conditions shown in the dialog.

## 1.22.0

### Minor Changes

- d4c798d: `mergeTelamonjsMessages(locale, appMessages)` from `@telamonjs/ui/i18n` merges the app's messages into the library's key by key, so an app can replace one `telamonjs.*` text and keep the rest of the namespace (a plain spread drops it). `setupZodLocale` merges the same way. `AppProviders` takes `instantTooltip: false` to leave out the instant hover hint, for apps with their own global tooltip.

### Patch Changes

- Updated dependencies [6149b0f]
  - @telamonjs/data@1.8.1

## 1.21.1

### Patch Changes

- 6274879: The command palette shows `Ctrl+` shortcuts as `⌘` on a Mac, so a menu writes each shortcut once.

## 1.21.0

### Minor Changes

- 5f2aba8: `AdminShell` closes gaps that kept apps on their own layout:

  - The root container is `relative`, so absolutely positioned descendants (`sr-only` labels in
    tables) stay inside its overflow instead of scrolling the page outside the shell.
  - `impersonationBannerPlacement?: 'top' | 'content'` (default `'content'`): `'top'` renders the
    impersonation banner full width above the sidebar and the main column. The desktop
    `ModernSidebar` caps its height at its container, so its footer stays visible below the banner.
  - Command palette: a menu group with its own `href` carries its `shortcut` and is searchable by
    its id, like a leaf item.
  - `afterContent?: ReactNode` renders after `<main>`, inside the main column (a peek panel or
    drawer host); `innerClassName?: string` styles the div inside `<main>` that wraps `children`.
  - Documented: `can={() => true}` shows a menu the server already filtered as given, without
    filtering it again through the `PermissionsProvider`.

## 1.20.0

### Minor Changes

- a73e279: `useUrlFilters(defs, { openOnHover: true })` opens the Filters panel's selectors on hover instead of on click (the default), and an `'options'` filter takes its own `openOnHover` to override the panel's choice.

## 1.19.0

### Minor Changes

- 49abfba: Consumer gaps, round one:

  - `ConfirmActionDialog` (and `ConfirmDialogConfig`) take `variant: 'success'`, a green confirm
    button. While closing, the dialog keeps the title, description and button labels it had open,
    so an app that clears its state on close no longer flashes the default title.
  - `AuditChangesViewer` shows booleans as a localized "Yes" / "No" instead of `true` / `false`.
  - Export: `ExportColumn` takes `format(value, row)` and `width`; a list column takes the same as
    `meta.exportFormat` / `meta.exportWidth`. `exportToCSV` / `exportToExcel` / `exportToPDF` (and so
    `ExportMenu` and the ListPage export) write the formatted value in all three files; the width
    fixes the Excel column, in characters (CSV and PDF ignore it).
  - `AdminShell` takes `sidebarFooter` and `logoClassName` (forwarded to `ModernSidebar`) and
    `commandPlaceholder` for the command palette search.

### Patch Changes

- Updated dependencies [c28faa0]
- Updated dependencies [589cf8d]
  - @telamonjs/data@1.8.0
  - @telamonjs/logger@1.1.1

## 1.18.0

### Minor Changes

- e9ef4e1: `DialogDefaultsProvider` sets app-wide dialog header actions (e.g. a help button) once:
  `headerActions({ mode, title, item })` renders in every library dialog header — the
  CrudConfig view/edit/create dialogs (with or without `headerConfig`), `ViewDialog`,
  `EditDialog`, `CreateDialog`, `ViewPortalDialog` (`mode: 'portal'`) and any
  `DialogHeaderContent`. A dialog's own actions replace the default: `headerConfig.actions`,
  then the new `actions` prop of `ViewDialog` / `ViewPortalDialog`; `null` hides it.

### Patch Changes

- cd94b10: Fix: the ListPage "Filters" popover is capped at the available viewport height and scrolls. With many filters on a short window, the ones at the bottom ran off-screen with no way to reach them.
- Updated dependencies [933bd64]
  - @telamonjs/data@1.7.0

## 1.17.1

### Patch Changes

- 6049d42: The queue adapters (`createNestJSAdapter`, `createNextJSAdapter`) now throw an `Error` with the API's own message on a non-2xx response (superjson-wrapped `{ json: { message } }`, plain `{ message }`, or a class-validator message array) and the HTTP status on `error.status`, so the dashboard's toasts show "Invalid job config: …" instead of `Queue API error: 400 Bad Request - {"json":…}`. Bodies without a message keep the previous text.
- Updated dependencies [767d073]
  - @telamonjs/data@1.6.0

## 1.17.0

### Minor Changes

- c2af11a: Gaps reported by apps adopting `@telamonjs/ui`:

  - `activeFilter(key, overrides)`: `labels: { all?, active?, inactive? }` (I18nText) for feminine/plural wording, `allValue` to keep a legacy "all" value such as `'todos'`, and `options` (an array that replaces the generated options, or a function that decorates them, e.g. with a `dot`).
  - `AuditChangesViewer`: `fieldLabels` (a map or a function of the key) and a per-entry `label` carried in the diff (`{ field: { old, new, label } }`) name the fields; a renamed row keeps the raw key as its `title`.
  - `ThemeToggle`: `mode='menu'` opens Light / Dark / System (`setTheme('system')`); `AdminShell` `themeToggle` also accepts `'menu'`.
  - `DialogHeaderConfig.actions`: a node, or a function of the item (`null` in create), rendered at the right of the view/edit/create dialog header.
  - `ContentTabs` / `AdminTabs` (default variant): the tab bar now exposes the ARIA tabs pattern (`tablist`/`tab`/`tabpanel`, `aria-selected`, `aria-controls`, roving tabindex) with Arrow/Home/End keys, so `getByRole('tab')` works.
  - `useUrlFilters` panel (ListPage "Filters"): selectors open on click, not hover. `RichSelector`'s standalone default is unchanged.
  - `CardLink`: theme tokens instead of a fixed blue gradient, plus `description`, `className` and `iconClassName`.
  - `AvatarImage` with `loading='lazy'` renders a native lazy `<img>` over the fallback; Radix's eager `new Image()` preload is skipped. The default path is unchanged.
  - `SignInForm` `initialError`: shown in the same alert before any attempt, cleared by the next submit.
  - `ForgotPasswordForm`: `description` (helper text under the field) and `errorMessage(error)` to surface a safe backend message (e.g. a throttle); without it the generic error stays.
  - `PermissionMatrix` `onRoleChange(roleId, grantedPermissionIds)`: for APIs that replace a role's set; calls are serialized per role (latest set wins), pending cells are marked and a failure rolls the role back. Exclusive with `onToggle` (`PermissionMatrixProps` is now a union type alias).
  - Docs: calling `getIcon()` or another root helper from a Server Component, and the server-safe alternatives.

### Patch Changes

- Updated dependencies [9c326ae]
  - @telamonjs/data@1.5.0

## 1.16.0

### Minor Changes

- bf8a580: Root re-exports that have a subpath home are deprecated (JSDoc `@deprecated`, so editors strike them through). Every name stays exported from `@telamonjs/ui`; nothing breaks. The home of each one: `@telamonjs/ui/charts` (the charts, eager and `*Lazy`, `KPICard`, `ProgressTracker`, `ComparisonTable`), `/detail` (`Detail*`, `SemanticCard`, `SemanticField`, `StatusConfig`, `CardColor`), `/business` (`Timeline`, `KanbanBoard`, `CalendarWithEvents`), `/cards` (`StatCard`, `QuickAction*`), `/pickers`, `/filters`, `/i18n` (`msg`, `useText`, `TelamonjsI18nProvider`, ...), and `/server` for the server helpers `buildPrismaOrderBy`, `buildPrismaOrderByMulti` and `createPaginatedResponse`. The full list is in `docs/exports.md` and on the Deprecations page; `telamonjs migrate` rewrites the imports.

## 1.15.6

### Patch Changes

- 0c35cb9: Select, popover, dropdown menu, tooltip and hover card content opens on `z-[110]`, above the alert dialog (`z-[100]`). A select inside `ConfirmActionDialog`'s `inputs`, or any popover inside an `AlertDialog`, used to open behind the dialog.

## 1.15.5

### Patch Changes

- e3e7734: `FileUpload` no longer sends `DELETE <uploadEndpoint>?key=…` for the old file when a file is replaced (`maxFiles: 1`). That request went out before the form was saved, so cancelling the edit, or a failed upload, left the record pointing at a deleted file. The old object now stays: delete it on the server when the record saves with the new URL.
- bc894cc: The docs for `revalidatePathAction` and `AppProviders`' `revalidateAction` now say that a Server Action a client component references is callable by any visitor. They show an app-owned action that checks the session first, instead of wiring `revalidatePathAction` directly.

## 1.15.4

### Patch Changes

- ff03092: A menu item's `permission` accepts readonly arrays (`string | readonly string[]`), so an app can narrow it to its own permission union, `as const` arrays included, without `Omit`.

## 1.15.3

### Patch Changes

- 542fe68: `FileUpload` cancels its pending simulated uploads (no `uploadEndpoint`) when it unmounts, so no state update fires after the component is gone.

## 1.15.2

### Patch Changes

- 7289ce5: - `SignInForm` ignores a `?callbackUrl` whose path normalizes to `//…` and falls back to the `callbackUrl` prop.
  - `sanitizeSvg` and `sanitizeRichText` return `''` when no DOM is available. `CardLink` inserts a string icon right after hydration.
  - The `file` field's download button opens only http(s), `blob:` and relative URLs.
  - CSV export writes a leading `'` before text cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return. Numbers and numeric strings such as `-12.50` are unchanged.
  - `FileUpload` keeps the current file when its replacement is rejected for size or type.
  - The queue dashboard reconnects at once when the server ends a stream with `event: reconnect`.
- Updated dependencies [7289ce5]
  - @telamonjs/data@1.4.1

## 1.15.1

### Patch Changes

- 7cd02a6: Fix: the saved views "Share" link now works. It used `?view=`, which `ListPage` reads as the view dialog's entity id, and nothing applied it; it now uses `?sharedView=`, and opening the link applies the view once and removes the param (a broken link shows an error). Also: the query builder shows a number value of `0` instead of an empty input.

## 1.15.0

### Minor Changes

- 3a1ce22: `SignInForm` `errorClassName` (a string, or a function of the error code) and `ForgotPasswordForm` `errorClassName` restyle the error alert, merged over the default destructive style — e.g. an amber notice for one error code.
- 6fefb3e: `@telamonjs/ui/queue` exports `QueueDashboardHeader` and the type `JobStatusConfig`, names that
  don't clash with the root barrel. Its `DashboardHeader` and `StatusConfig` stay exported but are
  deprecated: the root barrel has different symbols under those names.

  The last hardcoded neutrals follow dark mode through theme tokens, with the same light look: the
  `Stepper` connectors and progress track, the `ZustandFormServer` loading skeleton, the
  `ZustandForm` section dots, the sub-list's inactive dot, the `SkeletonCard` stripe, the `range`
  field track, and the `ghost-info` button hover (`hover:bg-slate-500 hover:text-white` →
  `hover:bg-muted-foreground hover:text-background`).

### Patch Changes

- fc644e2: MultiSelect: the selected labels in the trigger are left-aligned again. They sat inside the trigger `<button>` and inherited the browser's centered text alignment.
- ef0bd27: The query builder's "does not contain" condition emits `{ NOT: { field: { contains, mode } } }`.
  It used to emit `{ field: { not: { contains, mode } } }`, which Prisma rejects (a `not` filter takes
  no `mode`), so applying that condition failed the list query.
- f81aeed: Saved views: a stored or imported view whose `config` is `null` is now rejected like any other
  malformed entry. It used to pass validation (`typeof null === 'object'`) and crash the table when
  applied.
- 4f890f6: Sharing a saved view no longer copies an empty `?view=` link when its config holds text outside
  Latin-1 (a search like `São João`): `encodeViewConfig` encodes the JSON as UTF-8 before base64.
  ASCII-only configs encode exactly as before.
- Updated dependencies [6125657]
- Updated dependencies [cc69ee7]
  - @telamonjs/data@1.4.0

## 1.14.0

### Minor Changes

- 5074019: `SignInForm`: `errorMessages` values may be React nodes (a message with an action link), plus `autoFocus`, `passwordPlaceholder` and `submitClassName`. `ForgotPasswordForm`: `emailPlaceholder`, `autoFocus`, `submitClassName`, and `onSubmit` may resolve any value (a server action's `{ success }`).

### Patch Changes

- Updated dependencies [37733ee]
  - @telamonjs/data@1.3.1

## 1.13.1

### Patch Changes

- e007602: Fix: an indeterminate `Checkbox` (e.g. a `PermissionMatrix` group with only some permissions granted) drew a check, which read as "all granted". It now draws a dash.

## 1.13.0

### Minor Changes

- d33c1fc: `PermissionMatrix` permissions take an optional `badge` (a short tag next to the name, e.g. Read / Write / Execute). `AuditChangesViewer` also reads per-field `{ from, to }` diffs.

### Patch Changes

- Updated dependencies [d33c1fc]
  - @telamonjs/data@1.3.0

## 1.12.0

### Minor Changes

- 81a2f78: Add `PermissionMatrix` and `AuditChangesViewer`, the first data-agnostic admin building blocks.

  - `PermissionMatrix`: roles × permissions grid of checkboxes grouped by permission group, with search, sticky header and first column, per-group "select all", system roles read-only by default, and an async `onToggle` that shows the cell optimistically, marks it busy and rolls back with a toast on failure.
  - `AuditChangesViewer`: renders an audit payload, whether a `{ field: { old, new } }` (or `{ before, after }`) diff, `before`/`after` snapshots diffed field by field with a "show all" toggle, or a plain object with collapsible nested JSON. Password/token/secret-like keys are masked by default; `redactKeys` adds more.

- 647bdbf: `SignInForm` and `ForgotPasswordForm`: localized credentials sign-in over next-auth (zod validation, password visibility toggle, pending state, next-auth error mapping with per-code overrides, same-origin `?callbackUrl` only, `onSubmit`/`onSuccess` overrides) and a forgot-password form that never reveals whether an account exists. The CLI app template's sign-in page now uses `SignInForm` instead of its own copy.

### Patch Changes

- Updated dependencies [91e6434]
  - @telamonjs/data@1.2.0

## 1.11.0

### Minor Changes

- 879cf7b: Shell, tabs, breadcrumb, page content and charts follow the theme in dark mode. Hardcoded light
  neutrals became theme tokens with the same light look: the `AdminShell` content column
  (`bg-slate-50/50` → `bg-muted/30`) and header border (`border-border/60`), the mobile breadcrumb
  home link, `PageContent`'s card, the `ContentTabs` underline/pill/glass/gradient variants and the
  `TabsList` track (`bg-border`). `LineChart`, `AreaChart`, `BarChart`, `PieChart` and `ChartWidget`
  paint axes and ticks with `--muted-foreground`, grid lines with `--border` and the tooltip with
  `--background`/`--border`, instead of Recharts' light-only defaults. App CSS that re-tinted these
  under `.dark` with `!important` can go.

  New `ThemeToggle` (light/dark button on next-themes, translated `shell.toggleTheme` label) and an
  opt-in `AdminShell` `themeToggle` prop that shows it in the header (default `false`).

- 5f84e3d: `activeFilter(key = 'active', overrides?)`: a ready-made All / Active / Inactive toolbar filter for a boolean column, labelled by the library messages, sending `?<key>=true|false` (nothing for "All", `allValue: 'all'`).

  `date` fields: `minDate`/`maxDate` also take another field, `{ field, offsetDays? }` (`{ field: 'start', offsetDays: 1 }` = strictly after it). The calendar follows that field as it changes, and the form rejects a typed day outside.

## 1.10.1

### Patch Changes

- 086a6d1: Fix: the desktop "Filter..." field of `SubList` (the list inside a `crud` field) did not filter. Its table, pagination and toolbar were memoized on the TanStack table instance, which never changes identity, so they skipped every filter, page and column-visibility change. They now re-render with the list.

## 1.10.0

### Minor Changes

- c0a1b87: New `@telamonjs/ui/menu` entry point: `filterMenuByPermission` and the menu types (`MenuItem`, `SingleMenuItem`, `GroupMenuItem`, …) with no React or Next.js import, so a menu config in a plain module and its unit tests no longer fail with "Cannot find module 'next/navigation'" from the root barrel. `useCrudMutations` takes a config with any `TResult` (`CrudConfig<T, TFormData, TResult>`), like `ListPage`.

## 1.9.0

### Minor Changes

- 6a0b542: `arrayQueryFn(fetchAll, { searchFields?, filterFields? })`: a `queryFn` for an endpoint that answers a plain array. It searches, filters, sorts and pages the array in memory and resolves a real `PaginatedResponse`, so apps stop hand-writing one-page wrappers. The generated app's `AGENTS.md` points to it.
- abb9a3c: `PermissionsProvider`: give the session's permission checker once instead of injecting it into every CrudConfig.

  ```tsx
  <PermissionsProvider can={perm => checker.can(session?.user, perm)}>
    <AdminShell menuConfig={menuConfig}>{children}</AdminShell>
  </PermissionsProvider>
  ```

  - Every `ListPage` below checks `config.permissions.*` and action `permission`s with it (row actions, the view dialog footer, portal section saving), and `AdminShell` filters the menu with it.
  - A checker the config declares itself (`permissions.can`, `actionsConfig.can`, `actionsConfig.userPermissions`) wins, and so does `AdminShell`'s own `can`. Without a provider nothing changes.
  - New `permissions.export` on `CrudPermissions`: gates the toolbar export menu (`list.enableExport` / `list.onExport`) the same way `create` gates the "New" button.

## 1.8.0

### Minor Changes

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

## 1.7.0

### Minor Changes

- 3fc8c80: `CrudConfig` accepts more of what apps already write, so these casts and wrappers can go:

  - **`mutations.getForEdit` may resolve the entity** (`TFormData | T`), so `getForEdit: api.getById` compiles without `as any` or an `asGetForEdit` wrapper. The edit form reads the fields it declares by name, as it always did.
  - **`headerConfig.iconColor` and `headerConfig.gradient` may be functions of the record** (`iconColor: r => (r.active ? 'green' : 'gray')`). Before, a function only compiled with a cast and was silently ignored at runtime; now it is resolved, falling back to `gray` and the default gradient when there is no record (the create dialog).
  - **`dialogs.*.defaultValues` accepts form-only keys** (`Partial<T> & Record<string, unknown>`): a create dialog can preset `categoryId` without a cast; keys of `T` keep their type.
  - **A `crud` field's `listFields` takes SubList columns** (`{ header, accessorKey | accessorFn, cell? }`, the `SubListField` type), the shape the sub-list always rendered, instead of `FormField` only. Drop the `as any` on each entry (and any `enableGlobalFilter` on it: the sub-list searches every column anyway).

  These casts are not needed with the current types and can simply be deleted: `columns: columns as any` (`ColumnDef<T>[]` is accepted), `headerConfig.badge.field: '...' as any` and `badgeField()` (`field` is a `string`), `mutations: { getForView } as any` and `readOnlyMutations()` (every mutation is optional). A local `asQueryFn` copy can be replaced by the one `@telamonjs/ui` exports.

- 8725a1c: `ListPage` gets a `header` slot: bars, alerts or status panels above the toolbar, rendered inside the list's root. In the embedded and infinite-scroll layouts it keeps its own height and the table fills the rest of the panel, so the footer stays at the bottom — no consumer wrapper (`flex h-full min-h-0 flex-col`) needed.

## 1.6.0

### Minor Changes

- 1e970d2: Menu items can declare a `permission` (a string, or an array where any of them grants, like a CrudConfig action's `permission`). Pass `AdminShell` a `can` checker (`can={perm => checker.can(session.user, perm)}` with `@telamonjs/permissions`) and the sidebar and Cmd+K palette show only the items it grants; the breadcrumb still labels routes from the full menu. The same rule is exported as `filterMenuByPermission(menu, can)`, which also drops groups left empty (unless they have an `href`) and stray separators. This replaces the hand-written `filterMenuByPermissions` helpers and custom `permission` fields apps carried until now.

### Patch Changes

- cc2f6ff: `@telamonjs/ui` no longer lists `framer-motion` or `@prisma/client` as peer dependencies: only `DashboardFullscreen` used framer-motion (for a fade-in, now CSS), and nothing imports `@prisma/client` (the server helpers build Prisma's object shape). Apps can drop both if nothing else of theirs uses them. Generated apps no longer install `framer-motion`.

## 1.5.1

### Patch Changes

- e7e3bd1: - Paginated `ListPage` (`list.infiniteScroll: false`) now honors `list.defaultPageSize`, `list.defaultSortBy`/`defaultSortOrder` and, with `urlSync`, a link's `page`/`pageSize`/`sortBy`/`sortOrder`/`search`. The `DataTable` created the table first with the store defaults (10 rows, no sort), so the first query and the URL ignored them.
  - `ListPage` with `urlSync` follows the URL after mount: Back/Forward and a link to the same page now update page, page size, sort, search, `urlFilters` and the toolbar filters listed in them (and refetch), instead of keeping the state read at mount. Returning to the page through a link that carries the list's params applies them, where the state left by the previous visit used to overwrite the link. Params the list does not own (`useUrlFilters`, dialogs) are left alone.
- Updated dependencies [5d52681]
  - @telamonjs/data@1.0.1

## 1.5.0

### Minor Changes

- 8f1ff5a: New `useUrlFilters(defs, { omit, fixed })` hook: builds the `ListPage` "Filters" panel from filter definitions (`'options'` with a local list or a server `load`, cascades via `dependsOn`, defaults shown as chips; `'dateRange'`; `'text'`) with the URL as the single source of truth. Returns `filtersPanel`, `activeFilters`, `onClearFilters`, the stable `values` for `config.query`, and `params`. The panel is a one-column `minmax(0, 1fr)` grid, so long options no longer overflow the popover.

  The "Filters" popover now stays open while the person works in it: typing in a field, or a selector/calendar opened from it with the focus inside. A plain hover-and-leave still closes it.

## 1.4.5

### Patch Changes

- 9696a07: `@telamonjs/ui/server` and the pagination types re-export `@telamonjs/data`, the new
  dependency-free package for the server half of a list, so a Next.js app and its backend share one
  definition. Nothing to change in apps: every name and behavior stays, and `getFilterOptions` still
  labels boolean options in the library's locale (pt-BR by default).
- 4f4ca89: With infinite scroll (the default), `ListPage`'s `urlSync` keeps `page` and `pageSize` out of the
  URL and ignores them in a link: every load starts at page 1 with batches of the config's size, so
  `pageSize=20` in the URL showed 50 rows. Sort, search and filters still sync.

## 1.4.4

### Patch Changes

- 21fdf84: `ListPage` with `urlSync` opens a link in the state it carries: `page`, `pageSize`, `sortBy`/
  `sortOrder` and `search` from the URL win over the config defaults on mount. Before, they were
  only written, so a shared or reloaded link fell back to the defaults. Invalid values are ignored.

## 1.4.3

### Patch Changes

- 899da7a: `ListPage` with `urlSync` keeps `pageSize` and the sort in the URL when a deep link already
  carries them: 1.4.1 skipped the second write of the mount (back to the URL being opened) while
  the first one, with the store's defaults, was still in flight, so the URL ended on the defaults.
  `useUrlSync` now compares a write against its own pending navigation.

## 1.4.2

### Patch Changes

- 548bb65: Exports drop a known extension (`.csv`, `.xls`, `.xlsx`, `.pdf`) from `exportFilename` before
  adding the date and the format's own extension: `'report.csv'` exported as Excel used to save
  `report.csv_<date>.xlsx`.

## 1.4.1

### Patch Changes

- `ListPage` with `urlSync` no longer loops on `router.replace` when `urlFilters` is passed inline
  (or omitted): the URL sync effect keys the toolbar filters by content, and `useUrlSync` skips a
  navigation that would not change the query.

## 1.4.0

### Minor Changes

- f87e9ae: Sort by data paths: opt-in `list.sortParam` and server helpers that read both wire forms.

  **Client.** `list.sortParam: 'path'` makes `ListPage` send a column's `accessorKey` with its dots
  (`customer.name`, `_count.items`) as `sortBy`, instead of TanStack's column id (`customer_name`,
  `_count_items`). Columns without an `accessorKey` keep sending their `id`. It applies to `queryFn`,
  `exportAll`, `list.onExport`, `toolbarContent` and the `urlSync` URL. The default stays `'id'`, so
  nothing changes on the wire until a list opts in; `'path'` becomes the default in the next major.
  Stored sorts accept both forms in both modes: `defaultSortBy: 'customer.name'` and saved views now
  highlight the right header (before, a dotted stored field showed no arrow and a header click added
  a second sort entry).

  **Backend contract.** `'id'`: `sortBy` is the column id, a dotted `accessorKey` with `.` → `_`.
  `'path'`: `sortBy` is the data path; order `_count.<relation>` with `{ <relation>: { _count: dir } }`.
  Before opting in, make sure the endpoint accepts the dotted form: a whitelist keyed by
  `customer_name` falls back to its default order for `customer.name` — add the dotted key alongside.

  **Server helpers.** `buildPrismaOrderBy` / `buildPrismaOrderByMulti` take an optional
  `sortableFields` and read both forms: a value with a dot is used as-is (underscores kept, e.g.
  `order_item.created_at`); `_count.x` / `_count_x` produce Prisma's relation-count order; a listed
  value is used as-is (`created_at` stays a column); other underscored values are decoded as legacy
  ids (`customer_name` → `customer.name`) — with `sortableFields`, only when the decoded path is listed.
  `createPaginatedService` passes its `sortableFields` through, and `sortableFields` now accepts a
  legacy id whose dotted form is listed (a dotted entry was rejected before, contrary to its docs).

  Behaviour changes for helper callers: `_count`/leading-underscore fields now build valid Prisma
  (they produced an empty key before); a value mixing dots and underscores is no longer re-split on
  its underscores; a `sortableFields` entry in `_` form (`customer_name`) is now taken as a scalar —
  list the dotted path (`customer.name`) instead.

- f32a4c4: Row actions `display.mode: 'auto'` now does what it promised: every action goes into the "⋯" menu on mobile (below 768px, the `useIsMobile` breakpoint) and stays inline (with `maxInline`) elsewhere. It used to behave exactly like `'inline'`.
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

### Patch Changes

- b6dcc0b: `ChartTooltipContent` and `ChartLegendContent` type their `payload` (and the tooltip's `active`
  and `label`) with recharts' own `TooltipContentProps` and `LegendPayload` instead of a hand-written
  copy, so the payload recharts hands to `content` type-checks as-is and future recharts minors no
  longer break the build. `formatter` now receives recharts' documented fifth argument, the whole
  tooltip payload, instead of the hovered data row (still available as `item.payload`).
- 5abed37: Raise the minimum versions of runtime dependencies to the current minors (no peer range changes).

  - `@telamonjs/ui`: `recharts` `~3.3.0` → `~3.11.0`; the `@radix-ui/react-*` primitives,
    `@tiptap/*` `^3.35.0`, `react-aria` `^3.53.1`, `react-stately` `^3.51.0`, `zustand` `^5.1.0`,
    `date-fns` `^4.4.0`, `dompurify` `^3.4.18`, `react-grid-layout` `^2.3.0`, `react-is` `^19.3.1`,
    `@tanstack/react-virtual` `^3.14.26`, `@uiw/react-textarea-code-editor` `^3.1.3` and
    `@vis.gl/react-google-maps` `^1.10.2`.
  - `@telamonjs/cli`: `fs-extra` `^11.4.1`. Apps created by `create-telamonjs-app` pin the same
    updated versions (`@radix-ui/*`, `@auth/prisma-adapter`, `date-fns`, `zustand`, `postcss`,
    `autoprefixer`, `prettier`, `prettier-plugin-tailwindcss`, `tsx` and friends).

- 9600019: `DispatchJobModal` sends an `array` schema field as an array: the input (whose placeholder asks
  for `["id1", "id2"]`) is parsed as JSON instead of being dispatched as the raw string, and a value
  that is not a JSON array is refused with the "invalid JSON" toast. Each field label is now
  associated with its input.
- 913a234: `useFormStore().setFormData()` (which `useForm(formId, initialData)` and `ZustandForm` call to load
  the record) no longer marks the form dirty. Loading data is the baseline, like react-hook-form's
  `reset()`: `isDirty` / `useForms().anyDirty` now turn `true` only after a field is edited
  (`updateField`), so they can drive an unsaved-changes guard. Before, every form was dirty as soon as
  it opened.
- 7a768f5: `ZustandForm` / `useForm().validate()` accept `0` in a required field (it was reported as
  missing) and reject an empty array (an empty required multiselect passed). `useForms().validateAll()`
  now validates every form instead of stopping at the first invalid one, so later wizard steps get
  their errors too.
- 4cbf64c: Queue dashboard real-time timeline (`QueueDashboard`): job rows are now buttons (Tab, Enter/Space
  open the details, visible focus ring) inside a list, and the row actions work: retry calls the
  adapter's `retryJob` (failed jobs only; hidden for `manualRetry: false` queues), remove calls
  `removeJob` after an inline confirmation (not offered for active jobs), both with the same toasts
  as the jobs list, and both hidden under `readOnly`. The actions also appear on keyboard focus, not
  only on hover. The hardcoded `#REPEAT` tag is gone; a "Recurring" badge marks only job scheduler /
  repeatable iterations. The timeline details (and its expanded view) and `DispatchJobModal` close
  on Escape and are announced as modal dialogs.
- Updated dependencies [2d019f6]
- Updated dependencies [ac040f3]
- Updated dependencies [06e660f]
  - @telamonjs/logger@1.1.0

## 1.3.1

### Patch Changes

- 25f34e0: `ConfirmActionDialog` (and `confirmDialog.inputs` on row actions) focuses the first input on open,
  so a reason can be typed right away. Without inputs, focus still starts on Cancel.

## 1.3.0

### Minor Changes

- 5a8b1b6: `ConfirmActionDialog` and `confirmDialog.inputs`: length, date and native field options, and an opt-in "disabled until valid" mode.

  - `ConfirmDialogInput` gains `minLength`/`maxLength` (on the trimmed value; `minLength` checks an optional field only once it is filled), `min`/`max` for `date` (set on the native input and validated), `options` as `{ value, label }` (new `ConfirmDialogOption`; plain strings still work), `placeholder`, `description` (help text announced with the field), `rows` for `textarea`, `suggestions` for `text` (a native `<datalist>`) and the native `inputMode`/`autoComplete`.
  - A `minLength`/`maxLength` input shows how many characters are missing or over as the user types, before any confirm attempt (new `validation.charactersMissing`/`charactersOver` messages in pt-BR, en and es).
  - New `disableUntilValid` (on `ConfirmActionDialog` and on `ConfirmDialogConfig`): the confirm stays disabled while any input fails, and every failing field shows its message live — muted until edited, as an error once edited or after an attempt — so the reason is always visible. Without it, nothing changes: the confirm stays enabled and messages show from the first attempt, as in 1.2.

- 0429b6c: `CrudConfig.permissions` no longer fails open silently.

  - In development, `ListPage` warns once per config when `permissions` declares operations but there is no way to check them (neither `permissions.can`, `actionsConfig.can` nor `actionsConfig.userPermissions`), which means every write button shows. Production behaviour is unchanged.
  - New opt-in `permissions.failClosed` (same name and meaning as in `@telamonjs/permissions`): with no checker, every declared operation and every action `permission` is denied instead of allowed — useful while the session that feeds `can` is still loading. Default `false`.
  - `applyCrudPermissions` now checks against the `actionsConfig` the list actually uses (it read `config.actionsConfig` for the dialogs only).

- 6349bde: `ListPage` export can cover every matching row, or hand the export to the app. The default is unchanged: "All" exports the rows already loaded.

  - `list.exportAll: true | { pageSize?, maxRows? }`: "All" fetches every row matching the current search, filters and sort through `query.queryFn`, page by page and sequentially, honoring `totalPages`. A progress toast offers Cancel. Rows are capped at `maxRows` (default 10 000), with a warning when the file holds fewer rows than the server total. Requests use `exportAll.pageSize`, else `defaultPageSize` (50).
  - `list.onExport(state: ListQueryState, format)`: an app-side export (e.g. a server-generated file). The menu lists the formats only and calls it with the same query `toolbarContent` receives. It wins over `exportAll`, shows the menu without `enableExport`, and errors show the export error toast.
  - `list.exportFormats` picks the formats offered.
  - `ExportMenu` gains `loadAll` (+ `allCount`) and `onServerExport`, and `DataTable` gains `exportMenuProps` to pass them through. New public `fetchAllPages()` helper and `ExportFormat`, `ExportLoadAllContext`, `ExportAllOptions`, `FetchAllPagesOptions`, `DataTableExportMenuProps` types.

  Fix: the paginated `ListPage` (`infiniteScroll: false`) no longer exports through a raw `Object.values` CSV without headers. It uses the same Excel/CSV/PDF menu as the infinite list, with the list's columns and filename, now also available below `lg` through a compact trigger.

- df92415: New public `QueryErrorState`: the error state for screens that run their own `useQuery`, so apps stop keeping a local `QueryErrorAlert`.

  - `error` (an `Error`, a string or any object with a string `message`) becomes the description; `title` and `description` take `I18nText`, with a localized "Failed to load data" default.
  - `onRetry` shows a "Try again" button, called with no arguments (`onRetry={refetch}` is safe), pending (disabled, spinner, `aria-busy`) while the promise it returns runs; `retrying` drives the same state from the caller. The button is `type="button"`.
  - It is now the single implementation behind the CRUD view/edit dialogs' load error, which gain a working "Try again" (they had none). The internal `DialogErrorState` is gone, and so is the never-set error branch of `CreateDialog`.

  Migrating a local `QueryErrorAlert({ message, onRetry })`: `message` → `title` (or `description`), `onRetry={() => refetch()}` → `onRetry={refetch}`, and add `className='mb-4'` where the layout relied on the local copy's margin.

## 1.2.1

### Patch Changes

- 790823c: Queue Real-time timeline: rows no longer overlap when a job label is long (for example a contract
  `description` used as the display name). The label truncates with a tooltip, the duration keeps its
  width, and the virtualized rows are measured instead of pinned to a fixed height.

## 1.2.0

### Minor Changes

- 575bf56: `ConfirmActionDialog` covers what apps kept local copies for. All additions are optional; `children` is still the trigger.

  - `body`: free content between the description and the buttons.
  - `confirmDisabled`: disables only the confirm button, from the caller's state.
  - `pending` + `pendingText`: caller-controlled pending. Passing `pending` (even `false`) means confirming never closes the dialog; the caller closes it when its mutation settles. While `true`, both buttons are disabled, the confirm shows a spinner and `pendingText`, and the dialog cannot be dismissed. Without `pending` the dialog keeps awaiting `onConfirm` and closing on success; `pendingText` labels that pending state too.
  - `title` / `description` accept JSX as well as text or `msg()`.
  - `ConfirmDialogInput` (also used by `confirmDialog.inputs` on row and menu actions) gains `type: 'date'` (native input, `YYYY-MM-DD`) and `validate(value, values) => I18nText | undefined`, shown as the field error and blocking the confirm.

  Migrating a local `ConfirmActionDialog` / `ConfirmFormDialog` copy (open/onOpenChange, pending, JSX title):

  | Local prop                                                                                                                         | Public prop                                          |
  | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
  | `open`, `onOpenChange`, `title`, `description`, `confirmText`, `pendingText`, `pending`, `variant`, `confirmDisabled`, `onConfirm` | same name, same meaning                              |
  | `children` (content between description and buttons)                                                                               | `body`                                               |
  | hard-coded "Confirmar" / "Cancelar"                                                                                                | localized defaults (or `confirmText` / `cancelText`) |

  Behaviour differences: with `pending` set, ESC and the overlay no longer dismiss the dialog while pending (the local copies only disabled Cancel), and a promise rejected by `onConfirm` is shown inside the dialog.

- 3276e93: `JobDetailPage` takes `moduleLabels` and `jobLabel`, like `QueueTabbedDashboard`. Its title and module badge now resolve through the dashboard's label precedence (`jobLabel` > contract `displayName` > formatted name), and the contract's `description` shows below the title. The page's enable switch also gets an accessible name.

### Patch Changes

- b44aa68: Four fixes reported by consumer apps:

  - `BarChart` rounds the bar's end in `layout='vertical'` (horizontal bars): `[0, 4, 4, 0]` instead of the top corners.
  - `ListPage`'s empty state no longer says "Start by adding a new item" when the "New" button is hidden (no `form`, no `dialogs.create`, or `permissions.create` denied). It shows the neutral `list.emptyDescriptionNoCreate` message instead; an explicit `list.emptyDescription` still wins and the search/filter "no results" copy is unchanged.
  - The `next-auth` peer is widened from exactly `5.0.0-beta.31` to `^5.0.0-beta.20`, the first v5 beta that accepts Next 15 and React 19 and already has every `next-auth/react` API the package uses.
  - `AdminForm` now spaces its sections in the non-flush layout without tabs (a `display: contents` wrapper kept the form's `space-y-6` from reaching them).

- 48df933: ListPage: closing a deep-linked dialog (`?view=<id>`) no longer reopens it when the
  set of dialog URL params changes during the close — e.g. `permissions` enabling
  `edit`/`create` as the session arrives. The first Escape now always closes the dialog
  and clears the param. The URL ↔ dialog sync compares what the URL asks for, not the
  spelling of the configured params.
- 1a6d140: Queue dashboard polish. The Real-time queue tables fit their panel: they no longer force a 704px minimum width (horizontal scroll, "Actions" cut off, job name hidden next to the "Late" badge); the job name truncates with a tooltip, status badges wrap below it and the action buttons wrap inside their column. Toasts and the Run Job dialog name the job through `jobLabel` instead of the raw id (enable/disable, settings saved, queue actions, dispatch). pt-BR: missing accents in the Run Job dialog messages.
- 339b47f: Clicking inside a row action's confirm dialog (its title, an `inputs` field) no longer opens the row's view dialog behind it, which left the confirm buttons unclickable. React bubbles clicks from portaled content (dialogs, the "..." menu, popovers) through the component tree, so they reached the row's click handler. `InfiniteList`, `DataTable` (table rows), `VirtualDataTable` and `MobileCard` now only treat clicks inside the row's own DOM as row clicks, and ignore links and form fields as well as buttons and checkboxes. `VirtualDataTable` rows previously reacted to every click, buttons included.

## 1.1.0

### Minor Changes

- c3537bb: New public `ConfirmActionDialog`: the confirmation behind `confirmDialog` on row and menu actions, now exported for any button. It stays open while `onConfirm` is pending (spinner, disabled buttons, no dismiss), closes when it resolves, and stays open showing the error when it rejects (resolve `false` to stay open without a message). It also renders optional `inputs`.

  `confirmDialog.inputs` (`ConfirmDialogInput`: `text`, `textarea`, `select`) were typed but never rendered; they now render, required ones block the confirm while empty, and their values reach the action as a second argument — `handler(row, { inputs })` / `onClick(row, { inputs })` (`ActionContext`), passed only when inputs are declared so existing handlers keep receiving the row alone. `ConfirmDialogInput.label` accepts `I18nText`. A row action whose confirmed run fails keeps its error toast and now leaves the dialog open for a retry instead of closing it.

- 500114c: `CrudConfig` gains an optional `permissions` model (`CrudPermissions`): `create`, `edit`, `delete` and `view` name the permission each operation needs, checked with `can` (e.g. `perm => checker.can(user, perm)` from `@telamonjs/permissions`, so bypass roles and wildcards work) or, without it, against `actionsConfig.userPermissions`. It gates the "New" button and the create dialog, the row view/edit/delete (including the edit/view actions `ListPage` injects for `dialogs.edit`/`dialogs.view`), the view dialog footer, the edit dialog, the `?create`/`?edit`/`?view` deep links and `dialogs.view.portal.onSaveSection` (also in `CrudViewDialog`). `DataTableActionsConfig` gains `can`, which decides every action `permission` instead of the exact lookup in `userPermissions`.

  `CrudConfig.form` and `FormConfig.validation` are now optional. A read-only list drops `form` (no more `validation: undefined as any`): `ListPage` then offers no "New" button and no create or edit dialog. Configs without `permissions` and with a `form` behave exactly as before.

- a936899: Queue dashboard: module and job labels (#7).

  - `QueueTabbedDashboard` takes `moduleLabels` (module key → `I18nText`), used as the group titles in the Real-time and Configuration tabs. Its key order is the group order.
  - Job labels prefer the job contract's `displayName` over the formatted job name, in queue rows, timeline and history rows, job details and modal titles. A new `jobLabel` prop overrides both.
  - `moduleIcons` also accepts React nodes and icon components (e.g. Lucide icons), not only emoji strings.
  - Both tabs now order module groups the same way (`moduleLabels` order, then alphabetically). The queues table has fixed column widths, so columns line up across groups.
  - The "Disabled"/"Inactive" job badges are neutral instead of the blue `secondary` variant.

- c5bf250: `ListPage`'s `toolbarContent` also accepts a function that receives the list's current query (`ListQueryState`: `search`, `filters`, `sorting` and the `params` the list passes to `query.queryFn`), so an app's own export/PDF button can fetch exactly what the list shows. The plain `ReactNode` form keeps working.
- dd1a1a4: Toolbar filters (`list.toolbar.filters`) gain `allValue`, the explicit "no filter" value: it is dropped from the query, shown when nothing is selected and targeted by resets (chips, toggling a button off). With it, the first option is an ordinary option (rendered as a button), `'todos'`/`'all'` are ordinary values, and `defaultValue` applies even when it equals the first option. `TabToolbar.FilterButtons` accepts the same `allValue`. Filters without `allValue` keep the previous rules.
- bcb74d5: Close small component gaps found in consumer workarounds:

  - `masked` fields: `maskType` gains the `'cpf'`, `'cnpj'` and `'cep'` presets next to `'tel'` and is typed as that union (any other string still falls back to `mask`).
  - `textarea` fields: optional `rows` (default 4).
  - `StatCard`: truncated label, subtitle and `tinted` value carry their full text in a `title` tooltip.
  - `BarChart`: `allowDecimals` for the value axis and `categoryAxisWidth` for the category axis in `vertical` layout.
  - `CalendarWithEvents`: `onMonthChange(month)` fires with the first day of the month the user navigates to.
  - `ReportTable`: `showFooter` (default `true`) hides the "Showing X of Y records" line.
  - Form grids (`AdminForm`, `BaseForm`, `ZustandForm`, `WizardForm`) collapse to one column below `sm`, and every `grid`/`span` value now ships as a static class (`col-span-3`/`col-span-4` were never generated). Desktop layout is unchanged.
  - `useCrudMutations`: the mutation resolves after the invalidated list's first refetch attempt, so dialogs close over a fresh list; a failing refetch still settles on its first failure instead of waiting for retries.
  - Dialog header `badge.getLabel` may return an `I18nText` (a `msg()` is resolved), like `badge.labels`.

### Patch Changes

- a461d05: The view dialog footer now follows the row actions: **Edit** is hidden when `standard.edit` is `false`, and both **Edit** and **Delete** honor the action's `permission` (against `userPermissions`) and its `visible`/`enabled` for the record — evaluated against the list row, or the fetched record on a deep link. Before, the footer offered Edit whenever `dialogs.edit` existed and Delete whenever `standard.delete` was set, so users who could not edit or delete a row from the table still got the buttons in the dialog. `ViewDialog` gains the optional `canEdit`/`canDelete` gates (also accepted by `CrudViewDialog`'s `footer`).

## 1.0.4

### Patch Changes

- 7177dfb: Server pagination, row actions, queue polling and form-path hardening:

  - `createPaginatedService`: `baseWhere`, visibility rules and search/filters are now always combined with `AND`. Before, a `baseWhere` with its own `AND` replaced the search conditions, and a visibility rule with a top-level `AND`/`OR` dropped `baseWhere`'s other keys (e.g. `deletedAt: null`), which could show hidden rows.
  - `createPaginatedService`: an invalid `sortOrder` falls back to `defaultOrderDirection` instead of reaching Prisma, and the new optional `sortableFields` option ignores any `sortBy` outside the list (the default sort applies).
  - Row actions in the "…" menu now honour `confirmDialog` (including a standard delete moved to the menu by `display.mode: 'dropdown'`). They used to run straight away.
  - `QueueTabbedDashboard`: the real-time timeline polls only as a 30s safety net while SSE is connected and stops polling while another tab is open. The new optional `pollInterval` prop (default 2000 ms) sets the interval used while SSE is down.
  - Form visibility helpers ignore field paths that go through `__proto__`, `constructor` or `prototype`.

- Updated dependencies [a599b51]
  - @telamonjs/logger@1.0.2

## 1.0.3

### Patch Changes

- `ModernSidebar` no longer causes a hydration mismatch for users who saved the compact sidebar. The sidebar store read the preference from localStorage while being created, so the first client render differed from the server's and Radix ids shifted; it now reads it after hydration.

## 1.0.2

Tagged but not published to npm: 1.0.3 includes it.

### Patch Changes

- `react-grid-layout` is now a dependency instead of an optional peer. The root entry reaches `DashboardGrid`, whose dynamic `import('react-grid-layout')` failed the build ("Module not found") in apps that had not installed it.

## 1.0.1

First public release of `@telamonjs/ui`. Release notes: [CHANGELOG.md](https://github.com/telamonjs/telamonjs/blob/main/CHANGELOG.md).
