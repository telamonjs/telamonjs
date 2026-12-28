# Changelog

## ui 1.85.0, cli 1.36.0 (2026-12-28)

**Read before updating:**

- `toolbar.collapse: false` wraps the toolbar from 768 to 1023 px. In 1.84.0 the row scrolled sideways there, with its last buttons out of sight.
- A `BulkAction` with `preview` and `confirmDialog` now uses the `confirmDialog` (title, icon, colour, button texts), which was ignored. Remove it to keep the old look.
- A form refuses a date outside `minDate`/`maxDate` in a field with a dotted name (`period.end`): these limits were not checked on submit.
- The field type `'month'` is no longer the browser's input: it is `MonthInput`, with the same `YYYY-MM` value.
- The bar of the bulk actions wraps when its buttons do not fit, the description of `EmptyState` is wider, and a value cut in a `SelectTrigger` starts at the left.
- `generate module`: a boolean `list.status` whose `labels` has `false` first gets its two buttons swapped the next time it is generated.
- `generate module`: the tab of a parent passes the parent's name to `<name>ConfigFor(id, name)`. An app that owns that `config.tsx` adds the optional argument to its factory before generating again.

New in `@telamonjs/ui`:

- `MonthInput`, and the field type `month` with `minDate` and `maxDate`; `useFormat().month`.
- `toolbarMenu` on `ListPage`: items of the app in the "⋯" menu of the toolbar, on a desktop and on a phone.
- The view dialog: actions of the row in its footer (`footer: 'start' | 'end'`), and `footerClose` for a "Close" that is always there.
- `BulkAction.display`: a button of its own or an item of the menu.
- `stats.position: 'chips'` in a dialog header, `tabsVariant: 'underline'` and `tabsNavigation: false` in a form with tabs. The three have a default for the whole app in `DialogDefaultsProvider`.
- `toolbar.search.width: 'sm'`, `toolbar.filterIcon`, `toolbar.filterSeparators` and `showAll: 'start'`; `emptyValue` on `AuditChangesViewer`.
- `FileUpload compact`: one line, as high as an input. `showPreview={false}` no longer hides the error of a file.

New in `@telamonjs/cli`:

- `list.toolbarFilters`: the filters in sight, a select each in the toolbar; the others stay in the Filters panel. A `boolean` field may be a filter without being the status.
- The create dialog in the tab of a parent shows the name of that parent.

## ui 1.84.0, cli 1.35.1 (2026-12-26)

**One way to choose a period, everywhere.** [Choosing a period](https://telamonjs.com/docs/components/date-range) says which of the three to use.

**Read before updating:**

- `DateRangePicker`, the `daterange` field and the `dateRange` filter of `useUrlFilters` take two clicks. Before, the first click applied a one-day period and closed the calendar. For one day, click it twice. A test that clicks a day needs the second click.
- `DateRangePickerDialog` and `TabToolbar.DateRange` call `onChange` on close only when something changed and the period is complete. One over `maxDays` cannot be chosen; before, it was cut without a word.
- With `list.toolbar.title`, a row that does not fit moves the counter, Export and Refresh into the "⋯" menu before the title is cut. From 768 to 1023 px the toolbar of every `ListPage` is one row that collapses, not a grid of up to five lines.

New:

- `@telamonjs/ui` `DateRangeCalendar`: the calendar with shortcuts, limits and hours, to embed in a panel of your own.
- `@telamonjs/ui` `DateRangePicker`: `minDate`, `maxDate`, `maxDays`, `confirm`, `withTime`, `label`, `showPresetName`, `clearable`, and the days as `YYYY-MM-DD` in the second argument of `onChange`, safe in any time zone. On a phone it no longer runs off the screen.
- `@telamonjs/ui` `useUrlFilters`: "All time" over a default period (`'allTime'` in `presets`), `defaultOnlyUnfiltered` for links that arrive with a filter, `maxDays`, and `dateRangeProps(param)` to show the period as a button in the toolbar.
- `@telamonjs/ui` `TabToolbar`: `actionsFirst`, and `icon={null}` on `PeriodSelector`.
- `@telamonjs/ui` the list toolbar no longer stays collapsed on a wide screen after a phone width (a small tablet that turns).
- `@telamonjs/cli` the users list of a new app has the created-at period in its toolbar.

## ui 1.83.0, queue 1.12.0, cli 1.35.0 (2026-12-26)

**An app can be on zod 3 or on zod 4.** On zod 3 this update asks for nothing and staying there is supported. To move, follow [Moving an app to zod 4](https://telamonjs.com/docs/reference/zod-4), in its order: these versions first, zod after. Look first for `.partial()` over a schema with `.default()`: on zod 4 a `PATCH` of one field writes the defaults over the others.

- `@telamonjs/ui` forms, sections of `ViewPortalDialog`, translated messages and the types work on both majors (peer `^3.0.0 || ^4.0.0`).
- `@telamonjs/queue` takes the zod the app has, in one copy, and the `schema` of a job contract from either.
- `@telamonjs/cli` a new app starts on zod 4, and what the generators write is right on both. The route `parameters/[id]` of `add admin parameters` is the one thing to change by hand in an app that has it and moves to zod 4: the guide has the lines.

Also:

- `@telamonjs/ui` `urlParam` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `CrudViewDialog` and `CrudEditDialog`: a dialog your own page opens by the address, outside a `ListPage`, asks before the browser's Back closes it with unsaved changes. Add it to the dialogs you open that way.
- `@telamonjs/cli` `generate crud`: `Float` and `Decimal` columns get a field that takes decimals, and an optional text or password left empty no longer stops the form. In a module you already have, change those fields by hand.
- Since cli 1.34.0, with the new `close()` of `int-harness.ts`: a test suite you wrote by hand that leaves rows pointing at the test users fails at its end. Delete those rows in `afterAll`, or keep the previous `close()`.

## ui 1.82.0, cli 1.34.0, auth 1.13.1 (2026-12-26)

**Read before updating.** What an app may have to do:

- **Copy two colors.** In your `globals.css`, light mode: `--destructive: 0 72.2% 50.6%` and `--muted-foreground: 215.4 16.3% 44%`, if you still have the values of the template (`0 84.2% 60.2%` and `46.9%`). White on the old red and grey on grey were under the 4.5:1 of the accessibility guidelines. With a light `--primary`, set the new `--primary-hover` to a darker one.
- **A type error on a map over every `StatusTone`**: there is a sixth tone, `purple`. Add `purple: STATUS_TONE_BADGE.purple` (or the class of your map).
- **`field.description` can be a function**: code of yours that reads it as a text has to deal with it.
- **Update the ui before you run `telamonjs generate module` again**: the detail page it writes passes `error` to `DetailHeader`.

What changes without a setting:

- **Forms that refuse more.** A rule between fields (`refine`, `superRefine`) also runs when a hidden field fails the schema, and one without a `path` shows its message above the footer. Before, the form was sent with the wrong values, or did not submit and said nothing.
- **Forms with tabs.** A section that is hidden or has no field loses its tab. `hideButtons` hides Cancel and the submit button there too.
- **A dialog with a `ZustandForm` asks before unsaved changes are lost.**
- **The rich text editor** shows its placeholder, and asks the address of a link or image in a box of its own, no longer in `window.prompt`.
- **Phones.** The main controls have 44 px to touch and the search fields 16 px of text, so iOS does not zoom. A long value on a card wraps instead of being cut.
- **Colors.** Error texts, the `*` of a required field and destructive items of the "⋯" menus are `red-700` (`red-400` on dark). Grey text on a tinted row is darker, and so are the confirm buttons.
- **Icons by name** in dialog headers, stats, form sections and cards come from the app's `setIconResolver` first.
- **`DataTable`**: the export and the default phone card leave out hidden columns, and `enableRowSelection` alone selects.
- **A text typed in the "Filters" panel** is applied when the panel is closed with Esc or a click outside.
- **Tests.** Accessible names of `DataTable`, `FileUpload`, `Breadcrumb` and `Carousel` follow the language of the app ("Page 2" is "Page 2 of 5"). An empty list has two create buttons with the same name: use the test id `toolbar-add-button`.

Lists:

- `@telamonjs/ui` toolbar: `toolbar.title`, `icon` and `titleAddon` put the page title in the row of the list, `toolbarEnd` a control at its end, `search.width` sets the search, `showColumns` adds the column chooser to infinite lists, `filtersMenu` puts every filter in one sheet on a phone.
- `@telamonjs/ui` `list.onAdd`, `list.emptyAction`, `list.statusBar`, `list.exportDelimiter`, `ReadOnlyCrudConfig`, `meta.align`, `visibleColumns` in `onExport`, `<ListDefaultsProvider actionsHeader>`.
- `@telamonjs/ui` row menu: `separatorBefore`, and the reason of a disabled action (`tooltip` with `showWhenDisabled`, also as a function of the row) is read under its label. An open menu no longer closes when the config is rebuilt.
- `@telamonjs/ui` a list that mounts right after a click on a link no longer cancels that navigation. A failed list says when it last tried.

Forms and dialogs:

- `@telamonjs/ui` `useDialogDirty(dirty)`: a form of your own inside a library dialog gets the question about unsaved changes.
- `@telamonjs/ui` `confirmSave` asks before saving only for some values; `dialogs.create.renderContent` puts a flow of your own in the create dialog; `formId` lets the Save button sit in the page header.
- `@telamonjs/ui` `boxed` switches, `description` as a function of the values, `headerConfig.stats.position` and `iconStyle`, `badgeTone` on tabs.
- `@telamonjs/ui` `RichTextEditor` uploads images (`onUploadImage`), and its `ref` inserts text at the cursor. The toolbar follows the cursor.
- `@telamonjs/ui` errors and help texts are read by a screen reader with their field, and a click on a label goes to its field.
- `@telamonjs/ui` new entry point `@telamonjs/ui/testing`: `submittedValues(config.form, typed)` tests what a form sends, without a DOM.

Shell:

- `@telamonjs/ui` rail layout: `navigation.drawer: 'list'`, `drawerFooter`, `logoText`, `collapsed` and `onCollapsedChange`.
- `@telamonjs/ui` `DetailHeader` takes `error` and says that the record failed to load. The classic menu has `aria-current`.

CLI and auth:

- `@telamonjs/cli` `spec.remove` in a definition says how the generated specs delete a row; `generate module` names what a deleted definition left behind; an error at the end of a generated spec is seen. `int-harness.ts` is yours: the cli changelog has the two lines to change by hand.
- `@telamonjs/cli` new apps: one account per email whatever its capitals, a 409 when two requests take the same email, and MySQL (search, and a clear refusal of what Prisma does not have there). To adopt the new sign-in, put the stored emails in lower case first: the SQL is in the cli changelog.
- `@telamonjs/auth` an empty `AUTH_SECRET` no longer hides `NEXTAUTH_SECRET` in the session token.

## ui 1.81.1 (2026-12-26)

- `@telamonjs/ui` **a form with a hidden field that the schema requires sends the other fields converted by the schema.** With `visibleWhen` hiding a required field (the parent of a record created inside its detail page, a form with modes), they went out as typed: a price kept in cents went out in its main unit, and a number or a date as text. Since the first version. If you made up for it in the app (a second `schema.parse` before the request, a multiplication), take that out, or the value is converted twice. Records saved through such a form are worth a look: a whole number passes the check of most APIs.
- `@telamonjs/ui` a hidden field inside a group (`person.code`) no longer stops the form without a message.

## ui 1.81.0, cli 1.33.2 (2026-12-26)

**Read before updating.** Four things change without a setting:

- **A `ListPage` with `urlSync` and a dialog with `urlParam` write the address without asking the server for the page again.** If a server page puts something back when a filter of the list goes away (a redirect that adds a default period, for example), that no longer happens for the filters of `ListPage` itself (`urlFilters` and the toolbar filters listed there). There is no error to see, only a list that asks for everything. Search your pages for `searchParams` next to a list with `urlSync`. The filters of `useUrlFilters` and the tabs still go through the server, unless you pass `shallow: true`.
- **The create and edit dialogs ask before the page is left with something typed**: a link, `router.push`, Back, Forward, closing or reloading the tab. If you had your own handler for this, take it out, or the user is asked twice. Keep `<AppProviders>` in the root layout, or Back is not covered.
- **The command palette finds whole pieces of words**, no longer loose letters: an abbreviation has to be in `keywords`.
- **In pt-BR the full-screen button of the dashboards reads "Tela cheia"**, no longer "Fullscreen".

- `@telamonjs/ui` address: opening a dialog, a filter, the sort and the page change it at once, and a link clicked meanwhile is no longer lost. `useUrlSync` and `useUrlFilters` accept `shallow`.
- `@telamonjs/ui` `useUnsavedChangesGuard({ page: true })` protects a form that is the page; `params` names the query params that take it off the screen. A save never asks.
- `@telamonjs/ui` `useUrlFilters`: a `dateRange` takes `defaultValue`, a period by name (`'last30Days'`); clearing goes back to it, and the list never asks without a period.
- `@telamonjs/ui` `DialogFrame` and `SplitDialogFrame` take `maximizable`.
- `@telamonjs/ui` the phone drawer of the classic menu is no longer see-through in an app without `--sidebar-*` colors; new apps of the cli use the Tailwind preset.

## ui 1.80.0, cli 1.33.1 (2026-12-25)

**Read before updating.** Four things change without a setting:

- **An empty `currency` field emits `null`, no longer a zero.** An optional schema, and the API behind it, must accept `null` (`.nullish()`). A required one now refuses the empty field: write it as `z.string().pipe(z.coerce.number())`, because `z.coerce.number()` alone still reads `null` as 0. A form that submits `FormData` leaves the empty field out.
- **A `relationship` field (`Combobox`) no longer opens by receiving the focus.** A click, Enter, Space, the down arrow or a typed character opens it. A test that only focused the field has to click or press a key.
- **A list with `list.reorder` looks like every other list**, with a status bar, and is a table with handles on phones. `list.frame: true` keeps the previous look, `list.mobile: 'cards'` the cards.
- **The form buttons are named by their text**: "Salvar" and "Cancelar", no longer "Salvar formulário" and "Cancelar formulário" (the same in English and Spanish).

A module that `telamonjs generate crud` already wrote keeps its schemas: change `z.coerce.number()` and `z.coerce.date()` of the required columns by hand, as the cli changelog shows. They save a cleared field as 0 or as 1970.

- `@telamonjs/ui` dialogs: closing the edit dialog, or a header function that throws, no longer takes the list down; turning the phone keeps the dialog and what was typed; `maximizable` adds a full screen button; header stats use the whole line and scroll by keyboard.
- `@telamonjs/ui` confirmations: `icon`, `iconColor` and `subtitle` give `ConfirmActionDialog` and `confirmDialog` a tinted header; `<DialogDefaultsProvider confirmHeader='tinted'>` turns it on for the whole app, the library's own confirmations included.
- `@telamonjs/ui` forms: `buttonIcons` takes the icons off the buttons, `form.sectionTitles: 'always'` shows the title of a single section, and a `relationship` field follows `focus` and `disabled`.
- `@telamonjs/ui` menus: a long menu opens on the active item, in every layout of `AdminShell`.
- `@telamonjs/ui` `useReturnFocus` is public, and in Safari the focus returns to the clicked button.
- `@telamonjs/cli` `generate crud`: a cleared number or date is refused or cleared, never saved as 0 or 1970. `generate module` accepts `list.footer` with `list.reorder`.

## ui 1.79.1, cli 1.33.0 (2026-12-24)

**Read before updating.** Nothing changes in an app until you run a command of the cli. In a new app the users module asks for at least 8 characters in a password (it was 5), and a new `Invitation` model has one more column, `pendingEmail`. `telamonjs add admin invitations` never rewrites a file that exists: an app that already has the module copies what it wants by hand, and the resend is worth it (see below).

- `@telamonjs/cli` `add admin invitations`: a resend whose email fails keeps the previous link working and answers 502; it checks the roles and the email again and stops after 5 (`MAX_RESENDS`); simultaneous requests answer 409 instead of a 500 or a duplicate, with one open invitation per email; the email is written in the app's language (`convites.email` in the messages); the mail port receives the open transaction (`{ tx }`), for an app that queues its email.
- `@telamonjs/cli` new apps: `hashPassword()` and `verifyPassword()` in `src/password.ts` and `MIN_PASSWORD_LENGTH` in `src/lib/password-policy.ts`, used by the seed, the sign-in, the users and the invitations.
- `@telamonjs/ui` rail layout: the top bar fits a narrow screen.
- `@telamonjs/ui` `FileUpload`: the files go under the drop zone where the two do not fit side by side, and a cut file name shows on hover.

## ui 1.79.0, cli 1.32.2 (2026-12-24)

**Read before updating.** The main button of a form is named by the text on it: a test that finds the button of a create form as "Save form" ("Salvar formulário", "Guardar formulario") has to look for "Create", or for your `submitText`. In a `CalendarWithEvents`, an event with `onEventClick`, the number of a day with `onDateClick` and "+N more" are now buttons.

- `@telamonjs/ui` `CalendarWithEvents`: works by keyboard, "+N more" opens the whole day, and `color` takes a name or any CSS color; events move to another day (`onEventDrop`), items from outside drop on a day (`onItemDrop`, `CalendarDragProvider`, `CalendarDragItem`), by mouse, touch and keyboard; a week view (`views`, `view`, `onRangeChange`).
- `@telamonjs/ui` `ListPage`: a `router.push` in `mutations.*.onSuccess` is no longer lost when the dialog has a `urlParam`; the focus stays in the list after a row is deleted, and goes back to "View" and "Edit" when their dialog closes.
- `@telamonjs/ui` dialogs with a function `title`: a failed load has a name, and the create dialog calls it with the default values.
- `@telamonjs/ui` command palette: a search selects the best match of any type, so an action with the exact name comes before a screen that matches loosely.
- `@telamonjs/ui` jobs dashboard: its four hand-made modals are real dialogs.
- `@telamonjs/cli` the app skill covers the calendar.

## ui 1.78.0, cli 1.32.1 (2026-12-24)

**Read before updating.** In the rail layout the command palette has a group per area and its items show only their own title ("Orders" under "Sales", no longer "Sales > Orders" under "Navigation"): E2E tests that look for the old text have to change. Every palette now opens near the top of the screen and has a line with its keys.

- `@telamonjs/ui` command palette: results from the server (`search`, in `AdminShell` through `commandPalette`), pinned items (`pinned`), the badge of the menu item, a second text (`description`), and Ctrl/Cmd+Enter, Ctrl/Cmd+click or a middle click to open in another tab.
- `@telamonjs/ui` command palette fixes: its items answer to the mouse and are drawn in full color; the shortcut of a `CommandPalette` of your own works with Caps Lock on.
- `@telamonjs/ui` closing a dialog, sheet, confirmation or rail menu that was opened without a trigger returns the focus to where it was.
- `@telamonjs/ui` `HelpDrawer` takes a `footer`.
- `@telamonjs/cli` the app skill explains when to use the search of the palette and when your own.

## ui 1.77.0, cli 1.32.0, queue 1.11.1 (2026-12-24)

**Read before updating.** The options of a toolbar's select filter are now `option`s in a `listbox`, no longer `button`s: E2E tests that look for them by role have to change. The queue filter "Needs attention" is now called "Attention". Remove the `@radix-ui/*` packages your app declares but does not import, then `pnpm dedupe`, and read the lockfile diff: in a monorepo where one app pins an older version of a package, `dedupe` can lower it in the others.

- `@telamonjs/ui` lists: a select filter loads its options (`loadOptions`), has a search field past 10 options and works with the keyboard; rows under headings (`list.groupBy`); previous and next in the view dialog (`dialogs.view.navigation`, Alt+Up and Alt+Down).
- `@telamonjs/ui` create dialog: more submit buttons (`submitActions`: "Publish", "Save and open", "Save and new"), fields filled by a link (`urlDefaults`), and form sections side by side (`column`).
- `@telamonjs/ui` fixes: the stats of a dialog header no longer crush the title; Cmd/Ctrl+K works with Caps Lock on; the jobs dashboard always shows how many queues need attention, its counters no longer overlap and the job details open in a real dialog.
- `@telamonjs/queue` `failureStreak.atLeast` is true only when retention may really have dropped a failure ("3 failures in a row", not "3 or more").
- `@telamonjs/cli` `generate module`: `form.sections[].column` (needs ui >= 1.77.0). New apps no longer declare Radix packages.

## cli 1.31.0, auth 1.13.0 (2026-12-24)

- `@telamonjs/auth` `currentUser()`, `optionalCurrentUser()` and `runAsUser()` in `/nest`: a service reads who made the request, once `RequestUserInterceptor` is registered as `APP_INTERCEPTOR` (one line in an existing app). It throws without a user or a context.
- `@telamonjs/cli` `generate module`, after you regenerate: dates, decimals and money follow the app's language, also in the name of a parent; a denied tab leaves the address of the detail page; the integration spec deletes every row it created and names the ones it could not. The generated screens need `@telamonjs/ui` 1.74.0 or later.
- `@telamonjs/cli` new apps start with a versioned migration, and `db:migrate` refreshes the Prisma client first.

## ui 1.76.0, queue 1.11.0 (2026-12-24)

- `@telamonjs/ui` jobs dashboard: a queue opens in place and shows the last error, the last runs, the failures in a row and since when, with "Run now", "View log" and a button of your own (`rowAction`). Filters with counts: "Needs attention", "Up to date", "Paused" and "All". A queue whose latest outcome is a failure reads "Failing" however old it is; before, it read "OK" one hour later. Below `lg` the Real-time tab scrolls as one page.
- `@telamonjs/queue` `failureStreak` in `GET /v1/queue/health`, which the failures in a row above need; `status` and the Prometheus gauges do not change. The history lists the runs by when they ended, not by when the job was created.

## ui 1.75.0, cli 1.30.0 (2026-12-24)

**Read before updating.** Defaults that change in every app: an empty list also shows the create button; the `size` of a column now takes effect; a labelled row action is named "Approve John" or "Approve", no longer "Approve item"; low-priority header actions leave for the "⋯" menu before the badges wrap; Cmd/Ctrl+K runs `navigation.onSearch`; on the second-factor step an error that is not about the code goes back to the password. Remove the `@radix-ui/*` packages your app declares but does not import, then `pnpm dedupe`: exact pins leave two copies.

- `@telamonjs/ui` lists: `list.notice` with `ListNotice`, `list.createLabel`, `list.errorTitle`, "No results for “term”" with a button that clears the search and the filters, column widths (`size`, `meta.grow`), `frame`, `expand.rowLabel`, `label` of an action as a function of the row, `footerContent` with the selected rows, and app-wide defaults in `ListDefaultsProvider` (`toolbar`, `frame`, `uppercaseHeaders`). Cards: several `subtitle` columns and `display.maxInlineMobile`.
- `@telamonjs/ui` forms: the `radio` field; `ConfirmActionDialog` scrolls its middle and takes `size`, `grid`, `bodyAfterInputs`, `footerNote` and password and radio inputs; `submitText` in the create and edit dialogs; the `wizard` field honours `visibleWhen` and date limits, finishes without the review and no longer nests a form; long `relationship` labels end in an ellipsis.
- `@telamonjs/ui` records and shell: `variant='plain'` in the portals, `footerActions` and up to three `badges` in `ViewPortalDialog`, `density` and `eyebrow` in `DetailHeader`, an app-wide `eyebrow`, `SemanticCard action`, `StatusBadge fullLabel`, `STATUS_TONE_BADGE`, `KanbanBoard columnWidth='fit'`. The rail keeps the picked area when only the query changes, and a portal whose section does not exist opens on the grid.
- `@telamonjs/ui` sign-in: one box per digit of the second-factor code (`secondFactor.codeLength`), a refused code is never sent twice, `title`, `errorMessage` and `lostAccess`, `forgotPasswordPosition`; `submitLabel` and `defaultEmail` in `ForgotPasswordForm`; `submitLabel` and `renderRules` in `ResetPasswordForm`.
- `@telamonjs/cli` `generate module`: `label.new` is also the text of the create button (needs ui >= 1.75.0: update it, then regenerate), `list.status.allLabel` and `list.footer`. The app templates carry the updated dependencies.

## ui 1.74.1 (2026-12-23)

- `@telamonjs/ui` the "⋯" menu of a list's toolbar stays open on the first mouse click: hover had just opened it, and the click closed it again.

## ui 1.74.0, cli 1.29.0 (2026-12-23)

- `@telamonjs/cli` `generate module`: date range filters (`date`, `datetime` and `createdAt` in `list.filters`, with shortcuts, in the list and in the status counts); enums whose values the app also creates at runtime (`open`); an `enum` used as `display` shows its label instead of the code (needs ui 1.74.0); a generated tab pointed at your own component is left alone, without the unused import. `telamonjs lint` no longer has the rule `actions-icon-tooltip`: `actionsConfig.standard.view/edit/delete` may be `true`. Regenerate your modules after updating.
- `@telamonjs/ui` `BarChart height='auto'` follows the number of vertical bars; a `?tab=` the user may not see is replaced in the URL by the tab shown; `dialogs.view/edit.title`, `list.reorder.getLabel` and the options a URL filter loads accept `msg()`.

## ui 1.73.0, cli 1.28.1 (2026-12-23)

- `@telamonjs/ui` rows that open in place: `expand` in `InfiniteList`, `DataTable` and `list.expand` of a `CrudConfig`. An arrow opens the row and `render` shows what goes under it, mounted only while it is open: one block (`layout: 'content'`) or `SubRow`s aligned to the columns (`layout: 'rows'`), also inside the mobile cards. The row click keeps doing what it did. Guide: https://telamonjs.com/docs/components/expandable-rows. `DataTable`'s `enableExpandableRows` and `expandableRowContent` keep working and are deprecated; **check after updating** tests that find their arrow by its old Portuguese name or by its place after the first column.
- `@telamonjs/cli` a new app's roles list opens each role to show its permissions, and the `telamonjs-ui` and `telamonjs-module` skills cover `expand`.

## ui 1.72.0, data 1.10.0, cli 1.28.0 (2026-12-22)

- `@telamonjs/ui` lists: row actions stay pinned to the right edge of a table wider than its box; `maxInline` counts only the actions a row shows; a custom action with the id `delete` gets the row; an empty list says "No results found" under a Filters-panel filter, which also turns `list.reorder` off; a late URL write no longer brings back the previous tab; phone cards render a column's `cell`. Headers: actions wrapped in `<HeaderAction priority="low">` move to a "⋯" menu before the title is squeezed, stats read label first ("Type: Estimate"), and dialogs on phones have an accessible name and a title of up to two lines. Forms: an empty `color` field no longer looks black, a `float` at rest shows the thousands separator, and `FileUpload` without an endpoint says "Selected, not sent yet" (new `hint`). New props: `StatCard` and `Progress` `tone`, `TabItem.permission`, `SemanticCard.bodyClassName`, `BarChart` `maxBarSize` and `tickFontSize`, `AuditChangesViewer.unredactKeys`, `badgeHref` and `badgeLabel` on menu items, more `helpTarget`s, and the `--rail-active` CSS variable. **Check after updating**: tests that read a header stat, a `float` field or the raw value on a phone card, and code that typed `StatCardProps['color']` as required.
- `@telamonjs/data` `createAuditRecorder` takes `ipAddress`, `userAgent`, `dedupKey`, a transaction (`record(input, { tx })`) and, with `system: true`, actors that are not users. Audit diffs leave out a secret sent back as the mask and nested keys that only changed order; `diff: 'deep'` reports nested objects per key.
- `@telamonjs/cli` `generate module`: `list.extraFilters` (filters that are not a field), `list.rowHref` (the row links to the detail page) and modules without a menu entry (`menu: { entry: false }`, or `menu: false` in the config).

## queue 1.10.0, cli 1.27.1 (2026-12-22)

- `@telamonjs/queue` a worker keeps the newest 100 completed and 500 failed jobs when a job carries no retention of its own. **Update if you have frequent schedules**: a class with its own `options` and no `removeOnComplete`, or a repeatable added through the raw queue, kept every finished run until Redis was full. The class's `removeOnComplete` / `removeOnFail` now apply to raw jobs too; `false` keeps everything.
- `@telamonjs/cli` the template's scheduler example uses `upsertJobScheduler` with a retention; the `telamonjs-ui` skill says what a phone gets out of the box.

## ui 1.71.0, cli 1.27.0 (2026-12-22)

- `@telamonjs/ui` `FormField.scale` on `float` fields: a lone thousands separator before three digits (pt-BR `1.500`) is 1500 with `scale` 0 to 2, and 1.5 with 3 or more or without `scale`. **Update from 1.70.0**, which read it as 1500 in every field: a value with three decimals typed with a dot (`1.025`) was stored a thousand times larger. Declare `scale: 2` in the money and percentage fields written by hand.
- `@telamonjs/cli` `generate module` writes `scale` on the form field of a `decimal`. Needs ui >= 1.71.0: update it, then regenerate.

## ui 1.70.0, cli 1.26.0 (2026-12-22)

- `@telamonjs/ui` the `float` field reads a typed thousands separator: in pt-BR `1.500` and `1.500,00` are 1500 (they were 1.5 and rejected), in en `1,500` is 1500. Stored values are read as before. Dialogs: `DialogDefaultsProvider` `headerActionsMode='append'` keeps the default header actions next to a dialog's own; header actions line up with the close button and no longer take the initial focus. `AdminShell` rail: `navigation.logoHref` and `logoLabel` make the logo a link. Help: `helpTarget` on `TabToolbar.Select` and `TabToolbar.StatsPills`, a `HelpDrawer` link to the open article leaves the extra tab, and `HelpStatusList` wraps a long label.
- `@telamonjs/cli` `generate module`: `label.counter: { one, other }` names the rows in the list counter, and the texts of a definition render as written (braces and `<` are escaped; a text escaped by hand now shows its quotes).

## ui 1.69.2 (2026-12-22)

- `@telamonjs/ui` the `ListPage` toolbar (and any `TabToolbar collapse='auto'`) collapses when content reaches the row without the toolbar rendering again, such as a section header's action that waits for the session. Before, the row overflowed and cut its last control. The `AdminShell` top bar measures its `HeaderAction`s the same way.

## ui 1.69.1 (2026-12-22)

- `@telamonjs/ui` a clickable `StatCard` (`onClick` or `href`) fills the height of its grid cell and centers its content: cards with and without a subtitle line up in one row.

## ui 1.69.0 (2026-12-21)

- `@telamonjs/ui` help drawer redesign. `HelpDrawer` has a sticky header (icon tile, `eyebrow`, title, Search / Copy link / Open as page / Close), `sections` pills that scroll to each part and mark the one being read, the `summary` as a 16 px lead, and a sticky footer with "Was this helpful?" (`onFeedback`, once per article and session) and a date-only "Updated on". It also has a segmented `extraTab` control (with `search: true`, the header's Search button opens that tab), cards for a key with several articles, and a "Part of the guide" banner for dialog help (`parent`). New content primitives in `@telamonjs/ui/business`: `HelpSection`, `HelpSubheading`, `HelpSteps`, `HelpFieldCards`, `HelpStatusList`, `HelpExample`, `HelpCallout`, `HelpFaq`, `HelpLinkChips`, `HelpLinkGrid`, `HelpParentBanner`, `HelpShortcuts`, `HelpInlineLink`, `HelpSearchResults`, and `Kbd` in `@telamonjs/ui`. "Show on screen": `showHelpTarget` / `HelpShowOnScreen` / a step's `target` dim the page around a `[data-help-target]` element while the drawer collapses to a strip. `useHelpTarget(id)` marks an element; `helpTarget` props cover `ListPage` filters and status options, `toolbar.helpTargets`, `TabToolbar` controls, `TabItem` and `StatCard`. `SheetContent` takes `showClose={false}`.

## ui 1.68.1 (2026-12-21)

- `@telamonjs/ui` `TooltipContent`, `HoverCardContent` and `DropdownMenuSubContent` render in a portal under `document.body`, like `PopoverContent` and `DropdownMenuContent`: a tooltip on a top-bar header action, inside an `overflow-hidden` row or card, or under the page header's chrome is no longer clipped or covered.

## ui 1.68.0 (2026-12-21)

- `@telamonjs/ui` fixes and dialog polish: `TriageQueue` keeps its action keys after the shortcut list closes; a standard `DataTableActions` action without `label`/`tooltip` is named with the translated message ("Delete", or "Delete <row>" with the new `rowLabelKey` in the actions config) instead of "delete item"; `ImpersonationDialog` moves to `DialogFrame` with the rich header (`icon`, `helpKey`, `size` props), a pinned search, a list that scrolls on its own, `description` on a second line, ↑/↓/Enter and the selected user in the footer, and long labels truncate; `DialogContent`'s column no longer grows past the dialog; the rail's area badge sits on the icon corner inside the button ("99+"); the shell logo fills its slot up to `--shell-logo-height` (44px). A regression test covers a help drawer opened from a dialog and closed right after.

## ui 1.67.0 (2026-12-20)

- `@telamonjs/ui` page chrome: `AdminHeader` (both densities), the `AdminTabs` strip, `TabToolbar` and the `ListPage` toolbar (desktop, phone, active-filter row) keep one 1px bottom border each and carry `data-slot="page-header" | "page-tabs" | "page-toolbar"`; only the last of them casts a soft shadow onto the content (dark mode tuned), also when the toolbar sits inside a section's scrolling content. `<ShellPage chromeShadow={false}>` or `data-chrome-shadow="off"` on any ancestor turns the shadow off. New `AdminHeaderDefaultsProvider` (`titleAddon={({ title, density, nested }) => ReactNode}`, `includeNested?`) renders a control after the title of every page-level `AdminHeader`/`DetailHeader`; `titleAddon` on those headers replaces it, `null` opts out. Drop a `className="border-b-0"` on an `AdminHeader` above a toolbar to get the separating line back.

## ui 1.66.0 (2026-12-20)

- `@telamonjs/ui` help per dialog, a wider help drawer and articles that open as a page: `helpKey?: string` on `ViewDialog`, `ViewPortalDialog`, `EditDialog`, `CreateDialog`, `DialogFrame`, `SplitDialogFrame`, the CrudConfig `dialogs.view|edit|create` entries and `DialogHeaderConfig` (the dialog's prop wins), handed to `DialogDefaultsProvider` `headerActions` as `ctx.helpKey`. `DialogFrame` and `SplitDialogFrame` render header actions in their default header (their own `actions?: ReactNode`, else the provider default with the new `mode: 'frame'`; `renderHeader` still wins). `HelpDrawer` `size?: 'md' | 'lg' | 'xl'`; `HelpArticle.href` shows an "Open as page" icon link, `HelpArticle.content` is a free-form body after the summary, and `steps` is optional. A `HelpDrawer` opened over a modal dialog returns focus to the dialog when it closes (it fell to `<body>`).

## ui 1.65.0 (2026-12-19)

- `@telamonjs/ui` `QueueTabbedDashboard` toolbars follow the `TabToolbar` rules: the Real time and History rows are `collapse='auto'` with one control height, so the search no longer squeezes when the row is narrow (a side panel open); the History date range moves into "Filters", the status buttons (dots, counts, "All" last) become a "Status" dropdown, then the row wraps. Status buttons use `filter-button-<value>` test ids. `TabToolbar` controls are 40 px tall on phones (below `md`) and 32 px from `md`, like a `ListPage` toolbar; its search uses 16 px text on phones and `FilterButtons` buttons carry `aria-pressed`.

## ui 1.64.0, cli 1.25.0 (2026-12-19)

- `@telamonjs/ui` toolbars: a `ListPage` or `TabToolbar collapse='auto'` row that still does not fit collapses in stages instead of scrolling or squeezing: select filters into the Filters panel, then (ListPage) counter, Export and Refresh into the "⋯" menu, then status buttons into one dropdown with dots and counts, then the row wraps. Controls never shrink below their content; `onCollapsedChange` receives the stage (`TabToolbarCollapseStage`), also in `data-collapsed`; `FilterButtons` takes `label`.
- `@telamonjs/ui` lists: `counts` may give the "no filter" option its own count (its value as a key) for statuses that overlap; `withScope` scopes every filter's `counts`; `dateRange` URL filters take `apiValue: 'utcDay'`; a single custom bulk action is a button.
- `@telamonjs/ui` components and i18n: `fmtText.number` and `fmtText.dateTime`; `TriageQueue` `autoFocus`; async `HelpDrawer` articles with a loading skeleton; `AdminHeader` `eyebrow` and `density='compact'`; `SemanticField` `href`/`permission` and node values; the i18n guide covers Server Components.
- `@telamonjs/ui` shell: new `HeaderAction` for `AdminShell` `headerActions`: its label drops to the icon below `sm` (kept as `aria-label` and tooltip) and `priority='low'` moves it into a "⋯" menu while the top bar does not fit; the rail layout's search is an icon button below `sm`. The top bar no longer overflows on a phone.
- `@telamonjs/ui` master-detail and empty states: `FlatTable` and `InfiniteList` take `isRowSelected` for the open record's row; `list.emptyDescriptionReadOnly` for users who can't create; a toolbar filter on its `defaultValue` is not "filtered" (the list's own empty texts show); `DetailCard` without `icon` draws no placeholder circle. A collapsing ListPage toolbar measures the row after the counter, Export and Refresh left it.
- `@telamonjs/cli` `telamonjs lint`: `i18n-untranslated` skips values listed in `messages/identical.json` (per locale, exact values or key globs) and values made only of acronyms.

## ui 1.63.0 (2026-12-19)

- `@telamonjs/ui` a `ListPage` toolbar no longer hides Refresh, Add or Export off the right edge when the desktop row does not fit (a side panel open): its `select` filters move into the Filters panel, counted on its badge, while search, status buttons and actions stay; `list.toolbar.collapse: false` keeps the sideways scroll. `TabToolbar` adds `onCollapsedChange` and finds `TabToolbar.Secondary` inside fragments.

## ui 1.62.0, cli 1.24.0 (2026-12-19)

- `@telamonjs/ui` lists: `list.rowHref` makes a row a real link to the record's page (Ctrl/Cmd/middle click open a new tab); `ToolbarFilterConfig.counts` fetches the counts of a filter's options; `defineStatus` builds the status buttons, the column cell and the dialog header badge from one tone map; `ListDefaultsProvider` sets an app-wide default for how row actions show. The empty list's "Add item" button follows the locale and `EmptyState` takes `msg()`.
- `@telamonjs/ui` components: `StatCard` takes `href` and `permission`; new `RecordLink` (a record link that turns into text without permission) and `FlatTable` (a plain, non-paginated table).
- `@telamonjs/ui` dates: `{ type: 'date', civil: true }` keeps a day as `YYYY-MM-DD`; `useUrlFilters` date ranges take `apiValue: 'instant'` and `presets` in the user's time zone; `fmtText.date`, `civilDate` and `currency` format values in `I18nText` slots.
- `@telamonjs/ui` work screens: `useUrlState` keeps one toolbar value in the URL; `TabToolbar.Search` takes `urlParam`; `<TabToolbar collapse='auto'>` moves `TabToolbar.Secondary` controls into a "Filters (n)" popover when the row does not fit; stat pills have the toolbar controls' height; two `useUrlSync` writes in the same tick no longer overwrite each other; the rail keeps a titled separator at the top of a menu, area buttons get `data-testid="rail-area-<id>"` and corner badges use 11 px text.
- `@telamonjs/cli` `no-raw-link` accepts `RecordLink` and skips a markdown renderer's link override; new apps start on `@telamonjs/ui` 1.62.

## cli 1.23.2 (2026-12-19)

- `@telamonjs/cli` `generate module` `list.reorder`: the generated spec case "a subset takes the places it held" holds for a module without `within` (the group is every row the suite made, not only the three the case reorders). Regenerate.

## ui 1.61.0, cli 1.23.1 (2026-12-19)

- `@telamonjs/ui` a reorderable `ListPage` keeps its own toolbar (status buttons with counts, counter, `showAdd`); the table brings no toolbar, column sorts or pager of its own. Before, `list.reorder` lost the toolbar filters, added a second Add button and, with a status filter on by default, left dragging off with nothing to clear it. New `reorder.partial`: `onReorder` gets the rows on screen and the server keeps the hidden ones in place, so filters and search leave dragging on.
- `@telamonjs/cli` `generate module` `list.reorder`: the API takes the rows on screen of one group (the rows a filter or a search hides keep their places) and the generated list sets `partial: true`. Needs `@telamonjs/ui` 1.61.0 or later.
- `@telamonjs/cli` `generate module <names>` also refreshes the generated specs of the named modules' parents and children, which build their rows: adding `list.reorder` to one module and regenerating only it left the other specs sending its position (a 400).

## cli 1.23.0 (2026-12-19)

- `@telamonjs/cli` `generate module`: `list.reorder: { field, within? }`, a list ordered by dragging. The `int` position is written by the server (out of the form and the bodies; a new row goes last), `within` keeps the order inside each parent, the API gets `PATCH /<name>/reorder { ids }` (every row of the group, one transaction, scope and parent checks, else 400), the list page drags once the parent filter is set and the parent's tab drags at once. Needs `@telamonjs/ui` 1.60.0 or later.

## ui 1.60.0 (2026-12-19)

- `@telamonjs/ui` reorderable rows: `DataTable` `reorder` (a drag handle per row, the arrow keys on it, "Move up"/"Move down" in the row menu; off with the reason while a search, filter, column sort or partial page hides part of the order) and `ListPage` `list.reorder` (the paginated table, a `permission`, a `within` filter, a refetch after each save).

## ui 1.59.0 (2026-12-19)

- `@telamonjs/ui` `SortableList`: a list the user reorders by dragging an item's handle (mouse or touch) or with the arrow keys while the handle has the focus. Each move is announced and saved through `onReorder(ids)` optimistically, with the order put back on a rejection; `renderItem` gets the handle and `moveUp`/`moveDown`.

## ui 1.58.0 (2026-12-18)

- `@telamonjs/ui` `Alert` takes `variant='warning'`: amber in light and dark (border, background, text and the icon), for something that needs attention but is not an error, announced as `role='status'` instead of interrupting as an alert.

## cli 1.22.2 (2026-12-18)

- `@telamonjs/cli` `generate module`: fixes a break of 1.22.1 for app code. The `<module>Options` loaders take `(search?, id?)` since then, so code that passes one straight as a React Query `queryFn` (`queryFn: unitsOptions`) handed it the query context as `search` and the select came back empty, often with no type error. The loader now uses `search` only when it is text; regenerate.
- `@telamonjs/cli` `telamonjs lint`: `i18n-untranslated` no longer warns about a value with no words outside its `{arguments}`, such as an ICU number format (`{value, number, ::currency/BRL}`) or `{n}/{total}`.

## ui 1.57.0 (2026-12-18)

- `@telamonjs/ui` `maskType: 'cpfCnpj'` on a `masked` field: a CPF mask up to 11 digits that switches to the CNPJ mask at the 12th, for a field that takes a person or a company. A saved value of digits only shows formatted.

## ui 1.56.0 (2026-12-18)

- `@telamonjs/ui` `TriageQueue` takes `fill`: the queue takes its parent's height and the focused item the height left between the counter and the actions, so a `renderItem` with `h-full` (a document preview beside a decision form) fills it. The item and the side list scroll on their own; on small screens the side list stays short above the item.

## cli 1.22.1, ui 1.55.2 (2026-12-18)

- `@telamonjs/cli` `generate module` (with a break for app code passing a loader as `queryFn`, fixed in cli 1.22.2): the select of a `ref` searches the parent list as the user types instead of offering only the first 100 parents, and a saved parent outside the returned page still shows its label (generated parents). The Filters panel's ref filters search the same way.
- `@telamonjs/ui` `FormField.loadField` is typed as what the select calls, `(search?, id?, dependsOn?) => Promise<IOption[]>`; the docs no longer describe a returned search function the select never called.

## cli 1.22.0 (2026-12-18)

- `@telamonjs/cli` `generate module`: `list.status` accepts a boolean field (an `active` flag). `labels: { true, false }` names its two buttons and the badge, `default` and `tones` take `'true'` and `'false'`; the list gets the status buttons with counts, the toned column and the dialog header badge, as with an enum, without migrating the column.
- `@telamonjs/cli` `generate module`: when a definition text changes, its untranslated copies in the other locales follow the new source text (so `i18n-untranslated` keeps flagging them); translated values are never touched.

## ui 1.55.1 (2026-12-17)

- `@telamonjs/ui` an `actionsConfig` with no action enabled (view, edit and delete off or absent, no custom actions) no longer draws an empty actions column, with or without `hideLoneView`. Seen in a list whose own `list.onRowClick` replaces the view action.

## ui 1.55.0 (2026-12-17)

- `@telamonjs/ui` clickable rows and mobile cards are reachable from the keyboard: Tab focuses the row, Enter or Space does what the click does, and keys on a control inside the row (checkbox, buttons, the "..." menu) keep their own meaning. `rowLabel` on `DataTable`, `InfiniteList` and `VirtualDataTable` names the row; `ListPage` names it "Open <view title>" when the view title is a function of the item. A row that does nothing on click is no longer focusable or styled as clickable.
- `@telamonjs/ui` `actionsConfig.hideLoneView` leaves out the view action of a row where it is the only one shown. `ListPage` turns it on when the row click opens `dialogs.view`, so a list with only a view dialog shows no "..." menu and no empty actions column; with edit, delete or a custom action visible, the menu keeps them all. `hideLoneView: false` keeps the view.

## ui 1.54.0 (2026-12-16)

- `@telamonjs/ui` `AdminTabs`: a tab taller than the screen scrolls inside its panel, so the header (`DetailHeader`, `AdminHeader`) and the tab strip stay on screen; before, the whole page scrolled them away (the record page generated for `detail.layout: 'tabs'`). A list with its own scroller still scrolls once. `ContentTabs` with `fillHeight` scrolls the panel too, where it used to clip what did not fit.

## ui 1.53.0 (2026-12-16)

- `@telamonjs/ui` `TabToolbar.Select` takes `aria-label`, so a dropdown without a visible label gets an accessible name (the trigger shows only the value). `TabToolbar.PeriodSelector` takes `aria-label` for its group and marks the chosen period with `aria-pressed`. The pt-BR kanban texts say "cartão" instead of "card", and an empty column says "Nada nesta coluna".

## ui 1.52.0 (2026-12-15)

- `@telamonjs/ui` exports `RichTextEditor`, `RichTextEditorLazy` and `RichTextEditorProps` from the root, for a rich text editor outside a form field (`<RichTextEditorLazy value={html} onChange={setHtml} />`). The lazy one loads Tiptap in its own chunk.

## ui 1.51.0 (2026-12-15)

- `@telamonjs/ui`: admin screens fit a phone (below 768px) by default; desktop is unchanged. Create, edit and view dialogs (including the ListPage row-click view), `DialogFrame` and `SplitDialogFrame` fill the screen with a header and footer that never scroll and respect the iOS safe areas. A `headerConfig` header shows the record first and its stats as a compact strip. Dialog footers fit one row (trash icon plus full-width Edit; forms drop Cancel). The ListPage toolbar is two rows, with the non-status filters in a sheet and icon-only Export and Refresh. `AdminHeader` drops the description and the fullscreen toggle. Mobile cards are more compact and take a `meta.mobile: 'badge'` status in the top row.

## ui 1.50.0 (2026-12-15)

- `@telamonjs/ui` `FileUpload` `presigned`: direct-to-storage multipart uploads (S3-style presigned part URLs). The app's server creates, completes and aborts the upload and signs one URL per part; the browser PUTs the parts straight to the bucket, a few at a time (`concurrency`, default 3), with real progress. A failed part, or a failed signing call, is retried with backoff and a fresh URL, waiting for the browser to come back online; removing the file, unmounting or a final failure aborts the multipart upload. `onComplete` receives what `completeUpload` resolved. The bucket's CORS must allow `PUT` and expose `ETag`. The `Progress` primitive now passes `value` through, so progress bars expose `aria-valuenow`.

## ui 1.49.0 (2026-12-15)

- `@telamonjs/ui/business` `SignagePanel` and `KioskLayout`, full-screen and shell-less. `SignagePanel` is a call display for a TV: the `current` call huge (code, label, place), the last `historySize` calls beside it, an offline banner while `connected` is false, an optional clock and a `chime` on each new call, with a "Tap to enable sound" button while the browser blocks audio. `KioskLayout` is a touch kiosk: larger text, 64px touch targets, no text selection or context menu, and `onIdle` after `idleTimeoutSeconds` without input.

## ui 1.48.0 (2026-12-15)

- `@telamonjs/ui/business` `ElapsedTime` and `Countdown`. `ElapsedTime` is a pill with the time since `since` ("7 min", "1 h 05", "2 d 3 h"), colored by `thresholds` (`{ afterMinutes, tone }`), with the start time in its title. `Countdown` ticks `mm:ss` to `until`, then shows the expired text and calls `onExpire` once; a polite live region announces only the milestones. Every instance on the page shares one 1 s clock and re-renders only when its own value changes; both render on the server without hydration errors.

## ui 1.47.0 (2026-12-15)

- `@telamonjs/ui` lists on phones: an infinite list without a height limit no longer fetches every page on its own (it loads as its end nears the screen, with a development warning); `mobileFill` on `AdminPortal`/`ContentPortal` makes the open section scroll by itself, so lists and other content can share a portal without per-panel wrappers; new opt-in `list.mobile: 'cards'` with column `meta.mobile` (cards below 768px, actions in a "..." menu, `cardComponent` now honoured by infinite lists); form grids of 3+ columns show two columns between 640 and 767px.

## ui 1.46.0 (2026-12-15)

- `@telamonjs/ui` rail navigation: an opt-in `navigation.layout: 'columns'`. On desktop the rail runs the full height, the logo sits in a cell above the area panel, and search and header actions sit above the content. Collapsed, the panel stays as a 64px column of item icons (tooltips, corner badges, an expand button with Ctrl+B) instead of opening as an overlay, and the footer's start block follows the columns. `footerStart` also accepts `({ collapsed }) => ReactNode`. The default `'bar'` layout is unchanged.

## ui 1.45.2 (2026-12-15)

- `@telamonjs/ui` popovers no longer freeze the page on touch devices. A tap no longer counts as a hover, and popovers inside a `Dialog` or `Sheet` stay non-modal, so nothing outside them stops responding. A mouse hover still opens hover popovers before any click, and lists inside dialogs keep scrolling by touch and by wheel.

## ui 1.45.1 (2026-12-15)

- `@telamonjs/ui` bulk actions: a `handler` that resolves `{ cancelled: true }` (the user closed a dialog it opened) ends quietly. There is no error toast and no refresh, and the selection stays.

## ui 1.45.0 (2026-12-13)

- `@telamonjs/ui/business` `ReadinessChecklist`: `canMarkNotUsed` per item (decides where "Not used" shows, passing items included) and `countOptional` (optional items count in the percentage).
- `@telamonjs/ui/business` `HelpDrawer`:
  - `searchable` (title search, accent-insensitive);
  - `readAt` on the article with `onUnread`;
  - article sections `before`, `troubleshooting` and `media` (video link);
  - optional step titles;
  - `getArticle(id)` to open one article by its id, with a "Copy link" action on it.

## ui 1.44.0 (2026-12-13)

- `@telamonjs/ui/business`: `ReadinessChecklist`, a verified go-live checklist. It has groups, statuses, a percentage over the counted checks, the blocking failures first and `onNotUsed`/`onCountAgain`.
- `@telamonjs/ui/business`: `ReleaseNotesToast` and `ReleaseNotesList`. The toast is a non-modal notice, shown once per session and never over an open dialog. The list groups notes by day and marks the ones after `seenAt` as new.
- `@telamonjs/ui/business`: `HelpDrawer`, a help side panel opened by a URL param. It renders structured articles (no markdown) and accepts an optional second tab.
- `@telamonjs/ui/detail`: `DetailAlert` takes `items` (with links) and `max`, then shows "and N more", with `role="status"`.
- Root: `useActiveNavigation()` (the rail's active area and item; `{}` outside rail mode) and `SheetDescription`.

## ui 1.43.1 (2026-12-13)

- `@telamonjs/ui` row actions with `confirmDialog` (the `ListPage` delete included): a failure keeps the dialog open and shows the error message inside it, not only in a passing toast.

## ui 1.43.0 (2026-12-13)

- `@telamonjs/ui` bulk actions (`ListPage` `bulkActions`, `BulkActionsToolbar`): optional `permission` (checked like the row actions), `preview` (a dialog with a summary and the blocked rows with their reasons, which leave the batch; it takes precedence over `confirmDialog`), `rowLabel`, and batch `undo`: a `handler` that resolves `{ batchId }` gets a "Done on N items · Undo" toast, and the list refreshes after the run and after the undo. New type `BulkActionPreview`. Existing actions behave as before.

## ui 1.42.0 (2026-12-13)

- `@telamonjs/ui/business`: new `TriageQueue`, a keyboard triage queue. One item is in focus, one key per action (J/K or the arrows move), the item leaves optimistically and comes back with a toast when `onAct` fails, Z or Ctrl/Cmd+Z undoes the last action that has `undo`, `?` lists the keys. It shows an "N of M" counter, an empty state and an aria-live announcement.

## ui 1.41.0 (2026-12-13)

- `@telamonjs/ui` `AdminShell` rail navigation: `navigation.activeHref` names the active item (and its area) when the URL does not; `navigation.onSearch` makes the top bar's search button run the app's own search, while Cmd/Ctrl+K still opens the palette; a link in `panelTop` closes the overlay and the drawer.
- New `SectionProvider`: a page that is one section gets the compact `AdminHeader` and the list-toolbar actions, without a one-tab `AdminTabs`.

## ui 1.40.1 (2026-12-13)

- `@telamonjs/ui` `AdminShell` rail navigation: an item `href` with a query (`/admin/hub?tab=a`) is active only when the URL carries those params; sections that differ by `?tab` light up one at a time. With none in the URL, the first one of the path is active.

## ui 1.40.0 (2026-12-13)

- `@telamonjs/ui` `AdminShell`: opt-in `navigation={{ mode: 'rail', areas }}` layout. It has an icon rail of areas with badges, tooltips and Alt+N shortcuts, a collapsible area panel with an optional Work/Configure switch and a `panelTop` slot, a top bar with the logo, search and `headerActions`, a footer with `footerStart`/`footer` slots, and a drawer below `lg`. Without `navigation` the shell renders exactly as before.
- New types `AdminNavigation` and `NavigationArea`; `BaseMenuItem.badgeTone` (`'warning' | 'info'`), used by the rail panel.

## ui 1.39.3 (2026-12-13)

- `@telamonjs/ui` fields: a cleared `float` emits `null`, like `number`, instead of `0`; an optional decimal is no longer saved as zero.
- `ListPage` dialogs: the deferred URL cleanup after a dialog closes is skipped when the app navigated to another route during the close delay.

## cli 1.21.0 (2026-12-11)

- `@telamonjs/cli` `generate module`: the unique index name is cut the way Prisma cuts it (columns part shortened, `_key` kept), so a long unique answers 409 with its own message.
- Generated spec: a value the `pattern` cannot sample is checked after `spec.body`; a read-only row is compared without its server columns; the delete-with-children case creates the child from its own body; the filter case of an optional field set by `spec.body` is a todo.
- New `spec.together`: groups of fields (refs that must match each other) the 409 case copies from the first row.

## ui 1.39.2 (2026-12-11)

- `@telamonjs/ui` `ListPage`: infinite scroll (the default) honors `query.refetchInterval` and `query.options.refetchIntervalInBackground`; before, only the paginated table polled.

## ui 1.39.1 (2026-12-10)

- `@telamonjs/ui`: `AdminPortal`/`ContentPortal` and the stat and quick-action cards fall back to blue for a color outside the card palette, instead of throwing and taking the page down.

## ui 1.39.0 (2026-12-10)

- `@telamonjs/ui` `list.onRowClick` receives `{ setParams }` (from `useUrlSync`) as its second argument, so a config can open its own URL param without a hook.
- `TabToolbar.StatsPills`: `value` takes a text, shown as is, and a pill takes a `title` tooltip. Numbers are still formatted for the locale.

## ui 1.38.0, cli 1.20.0 (2026-12-10)

- `@telamonjs/ui`: `ListConfig.onRowClick(row)` replaces what a row click does, which by default opens `dialogs.view`, for example to open an app's own dialog behind its own URL param. The row actions and the detail link keep working.
- `@telamonjs/cli` `generate module`: `permissions.extra: [{ code, description }]` declares codes the module's hand-written code uses, such as a custom endpoint or the writes of a `readOnly` module. Each gets a catalog line in `rbac.ts` and is never dropped as a stale default. Before this, a run removed a hand-added `<name>.write` from a read-only module. The `telamonjs-ui` and `telamonjs-module` skills mention both.

## ui 1.37.0 (2026-12-10)

- `@telamonjs/ui` `AdminHeader` goes compact inside an `AdminTabs` or `AdminPortal` section, where the tab or rail label already names the page:
  - it drops the icon, title, description, badges and fullscreen button;
  - its `actions` and `status` move into the toolbar of the `ListPage` whose `header` holds it (infinite and paginated modes), or else render alone in a slim right-aligned row;
  - with no actions it renders nothing.

  `inSection="full"` keeps the full header. `DetailHeader` always keeps it, because the record's name is in no tab label. Outside a section nothing changes. Generated list pages pick this up with no regeneration.
- `TabItem.description` is shown as the tab's tooltip. An `AdminPortal` item's `description` is also the rail tooltip.
- `PermissionMatrix`: the level select keeps a minimum width and shows the full level as its title, so many role columns no longer cut the label.

## ui 1.36.0 (2026-12-10)

- `@telamonjs/ui` `PermissionMatrix` can scope a granted permission to a level:
  - `levels` is the catalog;
  - `PermissionMatrixPermission.levels` lists the values each permission accepts;
  - `level` reads the current value and `onLevelChange` saves it, with the same optimistic, busy and rollback behaviour as `onToggle`.

  A granted cell of a leveled permission shows a small select of its allowed levels, or the level as text when read-only. Matrices without `levels` are unchanged.

## cli 1.19.2 (2026-12-10)

- `@telamonjs/cli` `generate module`: the 409 of a unique now matches a constraint name longer than 63 bytes, for example a long model name plus a preset's tenant column. Postgres cuts identifiers at 63 bytes, so the generated service compares against the cut name. Regenerate to pick it up.

## ui 1.35.0 (2026-12-09)

- `@telamonjs/ui`: `ScrollArea` takes `orientation="vertical"` for vertical lists. The content box becomes a block with `min-width: 0`, so items can `truncate` instead of widening the list. The default keeps Radix's table layout.

## ui 1.34.0 (2026-12-09)

`@telamonjs/ui` `KanbanBoard` takes `variant="flush"` for a full-bleed work screen. In that variant:
- columns are full height and divided by a border, with no gaps and no card shell;
- only the card list scrolls;
- a sticky column header has a thin strip in the column color.

The default `'card'` is unchanged.

## ui 1.33.0, cli 1.19.1 (2026-12-03)

- `@telamonjs/ui`:
  - `TabsList` takes `variant="pill"` (rounded buttons with no background bar) and `size` (`sm` or `md`). Both reach the triggers through context.
  - `TabsTrigger` takes `count` and `highlight`.
  - The default variant is unchanged.
- `@telamonjs/cli`: the app template's `AGENTS.md` and the `telamonjs-ui` skill allow pill tabs for segment or filter tabs inside a page.

## ui 1.32.0, cli 1.19.0 (2026-12-02)

- `@telamonjs/ui`: `useTabUrlSync({ allowNone: true, defaultTab })` opens on `defaultTab` when the URL has no tab. The launcher (`null`) is written as `?tab=all`, which is reserved in that mode. Without `defaultTab`, nothing changes.
- `@telamonjs/cli` `generate module`: with `detail.defaultTab`, a rail detail hub opens on that section, for example `'data'`, with "All sections" still in the rail. It is valid only with `layout: 'rail'` and must name a declared or child tab. Generated code using it requires `@telamonjs/ui` 1.32.0.

## ui 1.31.0, cli 1.18.0 (2026-12-02)

- `@telamonjs/ui`:
  - `notify` (sonner's `toast`) is exported from the root, the same instance as the library's own notices and the mounted `Sonner`.
  - The root shadcn `toast` and `Toaster` are deprecated: they only show under their own `Toaster`, which apps generated by `telamonjs create` do not mount.
  - The stop-impersonation notice now uses sonner like the rest of the library.
- `@telamonjs/cli`: a new `prefer-notify` lint rule (warning) flags `toast`, `useToast` or `Toaster` imported from `@telamonjs/ui`.

## cli 1.17.0 (2026-12-02)

- `@telamonjs/cli` `generate module`:
  - **Tab icons:** detail tabs carry icons. A new `tabs.ts` gets `icon?` and `color?` on `DetailTab`. The Data tab gets `FileText`, and each child tab gets the child module's icon. An existing `tabs.ts` keeps working, with no migration.
  - **Rail layout:** a new `detail.layout: 'rail'` renders the detail hub's sections as an `AdminPortal` rail below the one-line header. It opens on "All sections".
  - **Lint:** `telamonjs lint` accepts an `AdminPortal` hub.
  - **Compatibility:** no ui upgrade is needed beyond 1.29.0.

## ui 1.30.0 (2026-12-02)

`@telamonjs/ui` `KanbanBoard` changes, all backward compatible:
- **Cards:** `renderCard` lets the app draw them.
- **Column headers:** `renderColumnHeader` replaces the whole header, while `columnSummary` shows the count plus a sum (`money` in cents, or `number`). A paginated column takes its server figures from `column.total`.
- **Moving a card:**
  - An `onCardMove` that returns a promise moves the card optimistically and reverts it if the promise rejects.
  - `confirmOnDrop` can cancel a drop.
  - A column can refuse drags (`draggable: false`) and drops (`droppable: false`).
- **Paging:** each column can show "Load more" (`hasMore` with `onLoadMore`).
- **Keyboard:** moves use dnd-kit's keyboard sensor, with localized announcements.
- **Layout:** columns have a fixed width and the board scrolls horizontally.

## ui 1.29.0, cli 1.16.2 (2026-12-02)

- `@telamonjs/ui`:
  - `AdminHeader` takes `badges` (next to the title, wrapping on narrow screens), and its `description` accepts a node.
  - The new `DetailHeader` turns a `DialogHeaderConfig` plus the record into a one-line `AdminHeader`:
    - the status as a toned badge and the stats as compact inline badges;
    - the actions in a fixed order, ending with maximize.
- `@telamonjs/cli` `generate module`:
  - The detail page header is the one-line `DetailHeader`, no longer the dialog header with stat cards.
  - Edit shows only its icon below `sm`.
  - Code generated by cli 1.16.2 requires `@telamonjs/ui` 1.29.0.

## ui 1.28.0, cli 1.16.1 (2026-12-01)

- `@telamonjs/ui`:
  - The new `CrudEditDialog` opens a config's edit dialog anywhere, with the same wiring ListPage uses.
  - `form.useTabs` is honored as the fallback of `dialogs.edit/create.useTabs`.
  - `EditDialog` no longer renders a function title while the record loads.
- `@telamonjs/cli` `generate module`:
  - The detail page follows `config.custom.tsx`: the view header config, `mutations.getForView` and the full edit dialog.
  - Its Edit button is primary with a pencil icon.
  - The view's "Open record" has its arrow back.
  - The Data tab has the same padding as the other tabs.
  - The template icon registry includes `ArrowRight`.
  - Code generated by cli 1.16.1 requires `@telamonjs/ui` 1.28.0.

## ui 1.27.0, cli 1.16.0 (2026-12-01)

- `@telamonjs/ui`:
  - **Forms:** stacked `AdminForm` sections render their label as a heading, with the section icon, and tabs use `section.icon`. Default placeholders keep a leading acronym ("Enter ZIP code", "Digite CEP").
  - **`DetailCard`:** takes `layout='vertical'` and `hideEmpty`.
  - **`DataTableActions`:** hides the menu trigger when no menu action is visible.
  - **`EditDialog`:** no longer passes `id` in the submitted values. It comes as the second argument, `onSubmitValues(values, { id })`.
- `@telamonjs/cli` `generate module`:
  - **New definition keys:**
    - `form.sections` (titled sections with icons, optional tabs);
    - a per-field `placeholder`;
    - `label.new` (the create title).
  - **Rows:** one inline action at most. With a detail page that is its arrow; everything else goes in the menu.
  - **The view dialog** shows only what its header does not, label above value, empty fields left out. With a detail page it has an "Open record" action.
  - **The detail page header** has the subtitle, the status badge and an Edit button.
  - **Counters** have an `=0` branch.
  - **Requirement:** code generated by cli 1.16.0 requires `@telamonjs/ui` 1.27.0.

## ui 1.26.0, cli 1.15.0 (2026-12-01)

- `@telamonjs/ui`:
  - `StatusBadge` takes `tone`, and the new `StatusTone` type and `STATUS_TONE_DOT` map share one palette between badges and filter dots.
  - `HeaderBadgeConfig` takes `tones` / `getTone`, so a dialog header badge matches the list.
  - `ListConfig.emptyIcon` sets the empty-state icon.
- `@telamonjs/cli` `generate module`:
  - Generated lists use the built-in create button (`TabToolbar.AddButton`).
  - The empty state uses the module icon, and a new `list.empty: { title, description?, icon? }` key sets its text.
  - One `statusTones` map per module drives the status buttons, the status column (now a `StatusBadge`) and the dialog header badge.
  - **Code generated by cli 1.15.0 requires `@telamonjs/ui` 1.26.0:** update both together.

## auth 1.12.0, cli 1.14.1 (2026-12-01)

- `@telamonjs/auth`: the idle limit can be resolved per session. `idle.ms` takes a function (sync or async; on the API it receives the resolved user), `null` means no limit, and too-low results are clamped to `touchEveryMs`. `missingActiveAt: 'authTime'` measures tokens issued before idle was enabled from their sign-in time.
- `@telamonjs/cli`: the monorepo template's `apps/api/nest-cli.json` sets `"deleteOutDir": true`, so `pnpm build` and `pnpm dev:api` never share an incremental `dist`.

## cli 1.14.0 (2026-12-01)

- `@telamonjs/cli` `generate module`:
  - Generated lists open a read-only view dialog on a row click, with edit and delete in its footer when the row allows them.
  - The view, edit and create dialogs share a rich header built from the definition: icon, color, the record's title and subtitle, and the status badge.
  - New optional definition keys `color` and `view: { stats }`.
  - The `telamonjs-ui` and `telamonjs-module` skills document these defaults.

## ui 1.25.0, auth 1.11.0 (2026-12-01)

- `@telamonjs/ui`:
  - `SignInForm` takes `secondFactor` to ask for a TOTP or recovery code when `authorize()` requires one.
  - A new `ResetPasswordForm` pairs with `ForgotPasswordForm` for the page an emailed reset link lands on.
- `@telamonjs/auth`: idle timeout on both halves of the session. `createAuthCallbacks({ idle })` stamps and renews `activeAt`, `createJwtAuthGuard({ idle })` answers 401 for an idle token, and `sessionState` can return `'idle'`.

## cli 1.13.2 (2026-12-01)

- `@telamonjs/cli` `generate module`:
  - A `permissions` override set after a module was first generated now reaches the permission catalog and the parent tab and menu lines. Stale default codes nobody uses are dropped.
  - Generated output uses ASCII punctuation only: the Prisma inverse marker and the service-base `onDelete` comment. Schemas generated by earlier versions keep their marker and still pass `--check`.

## cli 1.13.1 (2026-12-01)

- `@telamonjs/cli`: the `telamonjs-module` skill shipped with monorepo apps covers two more cases. One is the first versioned migration of an app bootstrapped with `db:push`: baseline the existing tables before `migrate dev`, so it does not reset the database. The other is writing a server-recorded child row (a status history) in the same Prisma call as the parent change.

## ui 1.24.0, cli 1.13.0 (2026-12-01)

- `@telamonjs/ui`:
  - `useFormat().civilDate(value, style?)` formats a date-only value (a calendar day stored as midnight UTC) without shifting it to the viewer's time zone.
  - `StatusBadge` takes an `I18nText` label, so one status map can carry translated labels.
  - Toolbar filter buttons: an option takes a `count`, `showAll` draws the "no filter" option as the last button, and `ToolbarConfig.showAdd` hides the toolbar's "New" button when the page header carries it.
- `@telamonjs/cli` `generate module`:
  - `readOnly: true` for rows only the server writes. It generates only `GET` list and `GET /:id`, the read permission and a list without create, edit or delete, plus a spec that seeds through Prisma and checks that writes answer 404.
  - `list.status` draws a status enum as buttons with a row count each. It supports groups of values, a default slice, rare values in the Filters panel and tones, and adds a counts endpoint.
  - Every generated list keeps its filters in the URL and has a header with the title, the definition's `description` and the "New" action.
  - New apps ship with agent skills: `telamonjs-ui` in every app and `telamonjs-module` in monorepos.

## permissions 1.7.1, cli 1.12.1 (2026-12-01)

- `@telamonjs/permissions`: `prismaScopeWhere` answers `none` with an empty `in` on a mapped column, which stays false when nested in an `AND` (Prisma drops an empty `OR` there). Apps that combined it with `AND` on 1.7.0 should update.
- `@telamonjs/cli`: `add admin audit` in a monorepo keeps a single `APP_INTERCEPTOR` import in an `AppModule` that already had one.

## permissions 1.7.0, data 1.9.0, cli 1.12.0 (2026-11-30)

- `@telamonjs/permissions`: scoped role assignments resolved on the server.
  - `createAccessControl({ levels, load, ttlMs })` gives `can`, `assert`, `where`, `canGrant` and `invalidate`.
  - Assignments are (user, role, optional scope target, optional validity), and each role permission carries an app-defined scope level.
  - Revocation takes effect within the cache TTL (one minute by default).
  - `prismaScopeWhere` turns a scope into a Prisma filter. `createPermissionsGuard({ access })` checks through it.
  - The Prisma fragment gains `RoleAssignment` and a nullable `RolePermission.level`.
  - Without `access`, the token's `permissions[]` path is unchanged.
- `@telamonjs/data`: `createAuditRecorder` records reads and domain actions (`record()`).
  - A dedup window applies to repeated reads, and subject references are supported.
  - A failed tenant resolution or write rejects, so a reveal is never handed out unaudited.
  - `createAuditInterceptor({ tenant })` fills the tenant of every HTTP mutation.
- `@telamonjs/cli`: `add admin audit --tenant --subjects <names>`.
  - **Tenant:** a tenant column, and every audit query confined by it.
  - **Subjects:** an indexed column and list filter per subject.
  - **Records and export:** explicit records, and an audited CSV export (`audit.export`).
  - **Postgres:** a trigger SQL file that makes the table append-only, with a purge function that records itself.
  - **Every audit table:** a `metadata` column.

## ui 1.23.0, auth 1.10.0, cli 1.11.0 (2026-11-30)

- `@telamonjs/cli` (`generate module`), new field types: `datetime` (`Timestamptz`, ISO 8601 with an offset),
  `json`, `enum` with `multiple: true` (`String[]`), `money` (integer cents, edited as currency), and
  `min`/`max` on `int`, `decimal` and `money`.
- `@telamonjs/cli`, new definition keys:
  - `server.fields`: server-only columns, omitted from the DTOs, the form, the wire type and the output (Prisma `omit`, no cast).
  - `index`: `@@index` blocks.
  - `unique[].where`: partial uniques (Prisma `partialIndexes` preview feature; the run warns until the schema enables it).
  - `parent` as an array, for a join module shown as a tab on each parent.
  - `display` naming a required ref.
  - Self-referencing refs.
  - `insertOnly`: no update or delete routes, client calls or list actions.
  - `spec.body` / `spec.change`: example values of the generated integration spec.
- `@telamonjs/cli`, generated code:
  - The service base has an overridable `listWhere(query)` hook for query params the definition cannot declare.
  - Spec samples vary per run (dates, decimals, coordinates), so a unique no longer collides.
  - A preset's `specParentWhere` confines the hand-written parents a spec picks.
  - `own` covers the generated API files, the spec included.
  - The "other side" warning is printed only when the line is really missing.
- `@telamonjs/auth`: `createAuthCallbacks({ claims })` copies the app's own claims user → token → session
  and swaps them on impersonation; `createImpersonationToken` carries the target's values in `target.claims`.
- `@telamonjs/ui`: `QueryBuilder` is public, with nested AND/OR groups (`maxDepth`) and a serializable tree value.
  The list toolbar's advanced filter no longer shows stale conditions after "Clear all".

## ui 1.22.0, auth 1.9.0, cli 1.10.0, data 1.8.1 (2026-11-29)

- `@telamonjs/cli` (`generate module` presets): a tenant preset now needs only official options.
  - The `service.where` slot (a `scope()` hook) scopes every query.
  - `model.unique` rewrites a unique's columns.
  - `parentWhere` confines parent lookups, and refs are checked on create and update.
  - `model.inverse` inserts a relation's other side into a hand-written model.
  - Generated `rethrow()` maps unique violations to 409 through `@prisma/adapter-pg`.
  - The integration harness loads `.env` under Jest and lets Jest exit. It is an owned file, so existing apps apply that change by hand.
  - New apps merge their messages with `mergeTelamonjsMessages`.
- `@telamonjs/data`: `PrismaExceptionFilter` reads the field of a P2002/P2003 from the `@prisma/adapter-pg` error shape.
- `@telamonjs/auth`: separate 401 texts for a missing token (`missingToken`) and a rejected user (`userRejected`). Both fall back to the previous text.
- `@telamonjs/ui`: `mergeTelamonjsMessages(locale, app)` deep-merges the library's messages with the app's, and `AppProviders` takes `instantTooltip: false`.

## ui 1.21.1, cli 1.9.1 (2026-11-29)

- `@telamonjs/cli`: fix: the monorepo template's husky hooks no longer fail every commit of an app with
  nothing linked. Existing apps: add `|| true` at the end of the `linked=$(...)` line of `.husky/pre-commit`
  and of the `installed=$(...)` line of `.husky/post-commit`.
- `@telamonjs/ui`: the command palette shows `Ctrl+` shortcuts as `⌘` on a Mac.

## ui 1.21.0 (2026-11-29)

- `AdminShell`:
  - The root is a positioned container (`relative`), so absolutely positioned descendants stay inside it.
  - `impersonationBannerPlacement: 'top'` renders the banner full width, above the sidebar and the column.
  - `afterContent` renders after `<main>` inside the column, and `innerClassName` styles the div that wraps
    the children.
  - `can={() => true}` skips client-side menu filtering for a menu the server already filtered.
- The command palette carries a group item's `shortcut` and finds it by id.

## cli 1.9.0 (2026-11-29)

- `telamonjs generate module` builds a module in a monorepo app (API and web) from a definition: the
  NestJS module, the web client, `CrudConfig`, page, menu entry and messages per locale.
  - It writes a detail hub with sub-resource tabs.
  - It writes an integration spec per module, with `spec.*` preset slots.
  - Generated files are regenerated, and the files the app owns are left alone.
- The `@telamonjs/cli/module` entry point exports the definition types and validation.
- `telamonjs lint`, `generate crud` and `add admin` check and write messages per namespace.
- New apps pin ui 1.20.

## ui 1.20.0 (2026-11-29)

- `useUrlFilters(defs, { openOnHover: true })` opens the Filters panel's selectors on hover instead of on
  click (the default). An `'options'` filter's own `openOnHover` overrides the panel's choice.

## permissions 1.6.0, queue 1.9.0, cli 1.8.0 (2026-11-29)

- `@telamonjs/permissions`:
  - `roleCode: (role) => string` reads roles of the app's own shape (for example `{ id, codigo, nome }`) for
    `bypassRoles` and `rolePermissions`, in the checker and in the Nest guard.
  - The guard takes `messages: { unauthenticated, forbidden }` and `unauthenticatedStatus: 403`.
    `createException(status, message, { user, required, request })` gets the context as a third argument.
- `@telamonjs/queue`: `messages.forbidden` (params `{ access }`) is the text of the 403 when `authorize` returns
  false.
- `@telamonjs/cli`:
  - `telamonjs migrate` points `'use client'` files at `@telamonjs/data`, not `@telamonjs/ui/server`.
  - `telamonjs link` warns when a local checkout is behind the pinned range, and `--quiet` makes a relink
    silent (the monorepo template's post-commit hook uses it).

## cli 1.7.1 (2026-11-29)

- Generated apps mount the library's `AppProviders` instead of a hand-written provider tree.
- New apps pin the current packages: ui 1.19, data 1.8, auth 1.8, permissions 1.5, queue 1.8 and logger 1.1.

## ui 1.19.0, data 1.8.0, auth 1.8.0, permissions 1.5.0, queue 1.8.0, logger 1.1.1 (2026-11-29)

- `@telamonjs/queue` and `@telamonjs/logger` ship real CommonJS (`require` → `.cjs`, with `.d.cts` types). The
  queue also has `typesVersions` for every subpath, so Jest (CJS) needs no `transformIgnorePatterns` and
  `moduleResolution: node` resolves `@telamonjs/queue/http` and the other subpaths.
- `@telamonjs/queue`: `QueueHttpModule.forRoot({ decorators: { routes: { events: [SkipThrottle()] } } })` adds
  decorators to one route. An unknown route name throws.
- `@telamonjs/permissions`: on a route marked `@AllowServiceToken()`, the guard admits an API-key caller
  (`request.servicePrincipal`). A principal with `permissions` is checked like a user.
- `@telamonjs/auth`: `createApiKeyGuard({ inject, verify: (key, request, ...deps) => … })`.
- `@telamonjs/data`: `createAuditInterceptor` takes `before` (load the old record ahead of the handler; it
  lands on `entry.before`), `diff: true` (`changes` becomes `{ field: { old, new } }`) and `ip` (resolve the
  client address).
- `@telamonjs/ui`:
  - `ConfirmActionDialog` has a `'success'` variant and keeps its texts during the close animation.
  - `AuditChangesViewer` shows booleans as localized Yes/No.
  - Export columns take `format` and `width` (Excel), also as `meta.exportFormat`/`meta.exportWidth`.
  - `AdminShell` takes `sidebarFooter`, `logoClassName` and `commandPlaceholder`.

## ui 1.18.0, data 1.7.0 (2026-11-29)

- `@telamonjs/ui`:
  - `DialogDefaultsProvider` takes `headerActions(ctx)`, a default header action (for example a help
    button) for every library dialog: CRUD view/edit/create, plain and rich headers, and
    `ViewPortalDialog`. A dialog's own `actions` replaces it, and `null` hides it.
  - `ViewDialog`/`ViewPortalDialog` take `actions`.
  - Fix: the ListPage "Filters" popover scrolls instead of running off-screen on short windows.
- `@telamonjs/data`: `sanitizePaginationParams` accepts raw query-string values and treats `''`/`'0'` as
  "not given".

**Consumer tests (ui 1.17.0):** `ContentTabs`/`AdminTabs` tab buttons became `role="tab"`, so e2e or unit
tests that select a tab with `getByRole('button', { name })` must use `getByRole('tab', { name })`.

**Type change (queue 1.6.0):** `QueueHttpDeps.jobConfigStore` became optional, so code that closes it
(`deps.jobConfigStore.close()`) needs `deps.jobConfigStore?.close()` under `strict`.

## ui 1.17.1, data 1.6.0, auth 1.7.0, queue 1.7.0 (2026-11-29)

`@telamonjs/queue`:
- `QueueHttpModule.forRoot({ messages })` overrides the API's user-facing messages by key.
- `authorize(access, user, request)` is an alternative to `readPermission`/`writePermission` for apps
  without `@telamonjs/permissions`.
- A failed clean on `'*'` reports the queues by display label and logs the raw Redis error, instead of
  sending it to the client.

`@telamonjs/ui`:
- The queue dashboard adapters throw the API's own error message, so toasts no longer show raw JSON.

`@telamonjs/data`:
- `PrismaExceptionFilter` takes `rules` (status and message per code) and `logger`.
- `computeDiff` has a `strict` mode, and `computeChanges` returns `{ before, after }`.
- `redactPayload` can match keys exactly: `{ match: 'exact' }`.

`@telamonjs/auth`:
- A missing secret in `createJwtAuthGuard` is a 500 configuration error, logged once, instead of a 401.
- `bearerFallthrough: false` makes an invalid Bearer token a hard 401.

## ui 1.17.0, data 1.5.0, auth 1.6.0, permissions 1.4.0, queue 1.6.0, cli 1.7.0 (2026-11-29)

Gaps found by the apps that adopted the previous releases. No breaking changes, apart from one type: see
`@telamonjs/ui`.

`@telamonjs/ui`:
- `activeFilter` takes `labels`, `allValue` and `options`.
- `AuditChangesViewer` takes `fieldLabels`, and a per-entry `label`.
- `ThemeToggle` has `mode: 'menu'` (Light / Dark / System).
- The dialog header has an `actions` slot.
- `ContentTabs`/`AdminTabs` expose `tab`/`tablist`/`tabpanel` roles and arrow-key navigation (a11y
  fix).
- The Filters panel's selectors no longer open on hover.
- `CardLink` uses theme tokens and takes `description`.
- `AvatarImage loading="lazy"` really loads lazily.
- `SignInForm` takes `initialError`. `ForgotPasswordForm` takes `description` and `errorMessage`.
- `PermissionMatrix` takes `onRoleChange(roleId, ids[])`, serialized per role with rollback.
  `PermissionMatrixProps` became a type alias, so an `interface … extends PermissionMatrixProps` no
  longer compiles.

`@telamonjs/data`:
- Real CommonJS output for every entry, so Jest with ts-jest loads it without transforms.
- `paginationArgs` and `PaginationInput`. The paginated service no longer requires `page`/`pageSize`.
- `resolveOrderBy(params, { sortableFields, defaultSortBy, defaultOrder })`.
- `buildPrismaOrderBy` no longer throws on a missing `sortBy`, and takes defaults.
- `PrismaExceptionFilter` maps P2023 to 400.
- `createAuditInterceptor` takes `anonymous` and `auditErrors`.

`@telamonjs/auth`:
- The `validateUser` cache store is pluggable (Redis), and `invalidateUser(userId)` invalidates a user
  across replicas.
- `messages` on the JWT and API-key guards.

`@telamonjs/permissions`:
- Roles may be plain strings everywhere: checks, `bypassRoles`, `rolePermissions`.
- `can` no longer requires `id`.
- New `@Authenticated()` and `@RequireAllPermissions()`. The OR/AND semantics are documented.

`@telamonjs/queue`:
- `QueueHttpModule` takes `decorators` (controller/read/write) and an optional `jobConfigStore`, whose
  config routes answer 501 without it. `redisMetrics` adds `GET /admin/metrics/redis`.
- Fix: wrapped routes keep their names, so Swagger operationIds are unique again.

`@telamonjs/cli`:
- `telamonjs link`/`unlink` work across a workspace (pnpm, npm or yarn): every `@telamonjs/*` dependency
  in every package is linked. `--package` narrows the scope.

## cli 1.6.0 (2026-11-29)

- `@telamonjs/cli`: generated apps run on Prisma 7.10.1. The connection moves to `prisma.config.ts`, the
  app connects through a driver adapter per provider (`@prisma/adapter-pg` or `@prisma/adapter-mariadb`)
  and `.env` is read through `dotenv`. The generator stays `prisma-client-js`, so imports from
  `@prisma/client` are unchanged. Existing apps are not affected.

## ui 1.16.0, auth 1.5.0, cli 1.5.0, queue 1.5.2 (2026-11-29)

No breaking changes: deprecated names keep working.

`@telamonjs/ui`:
- 100 root re-exports that also live in a subpath are marked `@deprecated`, pointing to that subpath
  (`/detail`, `/i18n`, `/charts`, `/business`, `/pickers`, `/cards`, `/filters`, `/server`). Editors
  strike them through. The list is in the docs under "Deprecations & migrating".

`@telamonjs/cli`:
- `telamonjs migrate [--dry-run] [--transform …]` rewrites an app's deprecated imports to their subpaths
  and renames `PaginationParams` to `ListQueryParams` where it types a `queryFn`. An opt-in transform
  unwraps `asQueryFn(...)`. Re-runs change nothing.
- `telamonjs lint` warns with `prefer-subpath-import`.
- The monorepo API template accepts `?token=` only on SSE requests.
- `commander` 15.

`@telamonjs/auth`:
- `sseOnlyQueryToken` and the `allowQueryToken` option restrict session tokens in URLs to SSE requests.
  The guard warns once when it accepts a URL token on a request that is not SSE.

`@telamonjs/queue`:
- The dashboard uses `@bull-board/api` and `@bull-board/express` ^9.14.0.

## ui 1.15.6 (2026-11-27)

- `@telamonjs/ui`: select, popover, dropdown menu, tooltip and hover card content opens on `z-[110]`, above the
  alert dialog (`z-[100]`). A select inside `ConfirmActionDialog`'s `inputs`, or any popover inside an
  `AlertDialog`, used to open behind the dialog.
- Release: the publish job runs in the `release` environment (deployments from `main` only).

## ui 1.15.5, queue 1.5.1, cli 1.4.4 (2026-11-27)

- `@telamonjs/ui`: `FileUpload` no longer sends `DELETE <uploadEndpoint>?key=…` for the old file when a file is
  replaced (`maxFiles: 1`). The request went out before the form was saved, so a cancelled edit or a failed
  upload left the record pointing at a deleted file. Delete the old object on the server when the record saves
  with the new URL. The docs for `revalidatePathAction` and `AppProviders`' `revalidateAction` show an
  app-owned Server Action that checks the session first.
- `@telamonjs/queue`: the SSE route drops a client that stops reading once 1 MiB of frames is waiting for it,
  instead of queueing every frame in memory until `sseMaxAgeMs`.
- `@telamonjs/cli` (generated apps): the production compose maps the chosen port to the image's port 3001, so
  `--port` other than 3001 works in Docker. A MySQL app starts without the bundled PostgreSQL migration, and the
  setup names the first one (`--name init`). The middleware refuses writes to `/api/*` whose `Origin` is another
  origin (403).
- Release: the workflow publishes only the commit `main` points to.

## ui 1.15.4 (2026-11-26)

- `@telamonjs/ui`: a menu item's `permission` accepts readonly arrays (`string | readonly string[]`). An app
  can narrow it to its own permission union, `as const` arrays included, without `Omit`.

## ui 1.15.3 (2026-11-26)

- `@telamonjs/ui`: `FileUpload` cancels its pending simulated uploads (no `uploadEndpoint`) when it
  unmounts. Before, the timer still fired after the component was gone, which in jsdom surfaced after
  test teardown as `window is not defined`.

## cli 1.4.3 (2026-11-26)

- `@telamonjs/cli`: `telamonjs link` adds an override for every package the checkout's ui declares as
  `workspace:^`, now `@telamonjs/data` as well as `@telamonjs/logger`. Before, `pnpm install` in a
  linked app failed with `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND` against ui 1.10.0 or later.

## auth 1.4.1, data 1.4.1, queue 1.5.0, ui 1.15.2, cli 1.4.2 (2026-11-26)

Stricter defaults and bug fixes across packages. Each package's CHANGELOG has the details.

- `@telamonjs/auth`: API-key guards reject any falsy verifier result. An explicit `maxAge` is enforced.
  The guard reads the `__Secure-` session cookie first. Impersonation cookies apply only to the session
  that started them.
- `@telamonjs/data`: filter keys must be own properties of `filters`. The cached paginated service keys
  its cache by service config and visibility; with hooks it is returned uncached. The audit interceptor
  attributes API-key writes and takes the entity type from the matched route.
- `@telamonjs/queue` (minor): job `timeout` is enforced (`JobTimeoutError`, `ctx.signal`). SSE streams
  end after `sseMaxAgeMs` with a reconnect frame. Dispatch enqueues the schema's parsed output. New
  `prefix` option. The dashboard can clear config fields.
- `@telamonjs/ui`: stricter `callbackUrl` and file-link handling. The sanitizers return `''` without a
  DOM. CSV text cells that start with a formula character get a leading `'`. `FileUpload` keeps the
  current file when a replacement is rejected. The queue dashboard reconnects seamlessly.
- `@telamonjs/cli`, generated apps:
  - The seed creates the first admin only on an empty database.
  - The production compose reads `NEXTAUTH_SECRET`, `DB_PASSWORD` and `SEED_ADMIN_PASSWORD` from the
    environment.
  - `images.remotePatterns` starts empty.
  - The Docker image builds and ships the migrations.
  - Grants are capped at the granter's permissions.
  - `generate crud` emits permission-checked Route Handlers.

## ui 1.15.1 (2026-11-25)

- `@telamonjs/ui`: the saved views "Share" link works. It now uses `?sharedView=` and is applied when the
  page opens. Before, it used `?view=` and nothing read it. The query builder also shows a number value
  of `0` instead of an empty input.

## ui 1.15.0, data 1.4.0, queue 1.4.2, cli 1.4.1 (2026-11-25)

Quality pass, plus the bugs it found.

`@telamonjs/ui`:
- `SignInForm`/`ForgotPasswordForm` `errorClassName` restyles the error alert. On `SignInForm` it can be
  a function of the error code.
- `@telamonjs/ui/queue` exports `QueueDashboardHeader` and `JobStatusConfig`. The clashing names stay as
  deprecated aliases.
- Fixes:
  - `MultiSelect` trigger labels are left-aligned again.
  - The query builder's "not contains" now emits a filter Prisma accepts.
  - A saved view with a `null` config no longer crashes the table.
  - Sharing a view whose search has accents produced an empty link; that is fixed.
  - The remaining hardcoded grays (Stepper, skeletons, the range field, `ghost-info`) follow dark mode.

`@telamonjs/data`:
- `AuthUser`, `FilterFieldConfig`, `FilterFieldType`, `FilterValue`, `FilterOption` and `FilterLabels`
  are exported from the root. `/prisma` still re-exports them.
- `AuthUser.role` accepts `@telamonjs/auth`'s `{ code }` shape.
- Fix: a boolean filter `transform` that returns a relation filter (`{ some: {} }`) is no longer coerced
  to a boolean.

`@telamonjs/queue`:
- The `history/all` and clean-all API messages are in English.
- `SSEBroadcaster` logs a failed unsubscribe.

`@telamonjs/cli`:
- `generate crud` finds the schema in the monorepo layout, in multi-file schema folders and through
  `package.json#prisma.schema`. It stops with a clear error instead of generating code that doesn't
  compile.
- The schema parser now handles braces inside strings and comments, and reads `@default(cuid())`
  correctly.
- Prettier runs safely on paths with spaces.
- The `create` setup failure is reported, with the manual steps.
- The build fails if the database scripts are missing.

## ui 1.14.0, data 1.3.1 (2026-11-25)

- `@telamonjs/ui`:
  - `SignInForm` `errorMessages` values may be React nodes, such as a message with an action link.
  - Both auth forms take `autoFocus`, a placeholder for each field and `submitClassName`.
  - `ForgotPasswordForm` `onSubmit` may resolve any value.
- `@telamonjs/data`: fix: `HealthModule` crashed a Nest 10 app at boot when it used `@nestjs/swagger` 7.
  The controller now declares its route param types.

## cli 1.4.0 (2026-11-25)

`@telamonjs/cli`: `telamonjs add admin invitations`.
- Adds an `Invitation` model that stores only a sha256 of the token and expires after 7 days. Resend
  rotates the token.
- Accepting creates the user with the invited roles in one transaction.
- Routes: `GET`/`POST /invitations`, `POST :id/resend`, `PUT :id/revoke`, and the public
  `GET by-token/:token` and `POST accept`.
- Pages: `/admin/convites` and a public `/convite/[token]` accept page that signs the new user in.
- Mail goes through a `MailSender` port that only logs by default. Replace it with your provider. The
  link is built from `NEXTAUTH_URL`.

## ui 1.13.1 (2026-11-25)

- `@telamonjs/ui`: an indeterminate `Checkbox`, such as a `PermissionMatrix` group with only some
  permissions granted, draws a dash instead of a check.

## cli 1.3.0 (2026-11-25)

`@telamonjs/cli`:
- `telamonjs add admin <audit|parameters> [--dry-run] [--cwd]` scaffolds admin-kit modules into an app
  generated from the templates (single app or monorepo).
  - The Prisma model is added as a marked block.
  - The permissions go into the `rbac.ts` catalog.
  - It adds the menu entry, pt-BR/en/es messages, the API (Route Handlers, or a Nest module) and the
    admin page.
  - `audit` uses `createAuditInterceptor` in the monorepo and audit calls in the single app's routes,
    plus `AuditChangesViewer`.
  - `parameters` adds typed key/value settings and a public endpoint.
  - Re-runs change nothing, and it never migrates. Hand-rolled apps should adopt the runtime pieces
    instead.
- The templates revoke a user's sessions when their password changes.
- In the monorepo template, the web API client shows the API's error message.

## ui 1.13.0, data 1.3.0 (2026-11-25)

- `@telamonjs/ui`: `PermissionMatrix` permissions take a `badge`, a short tag next to the name such as the
  action. `AuditChangesViewer` also reads per-field `{ from, to }` diffs.
- `@telamonjs/data`: `HealthModule.forRoot({ downStatus })` sets the status code when a check is down
  (default 503).

## cli 1.2.0 (2026-11-25)

`@telamonjs/cli`: new apps ship database-backed roles and permissions.
- The Prisma schema has `Role`, `Permission`, `RolePermission` and `UserRole` instead of the
  `RoleName` enum. `User` gains `active`, `accessChangedAt` and `sessionsRevokedAt`.
- The seed syncs a code-defined permission catalog with `diffPermissionCatalog` and creates an `admin`
  system role holding every permission.
- Sign-in materializes roles and permissions into the session. Changing a user's roles or a role's
  permissions marks the session stale, so it refreshes on the next request without a new login.
  Deactivating a user revokes their sessions.
- `/admin/papeis` has role CRUD and a `PermissionMatrix`. `/admin/usuarios` assigns several roles and
  activates or deactivates users. The shell uses `PermissionsProvider`, the menu items and CrudConfigs
  carry permissions, and every route checks them.
- In the monorepo, `AdminGuard` gives way to a global `PermissionsGuard` and `@Permissions(...)`, plus a
  `roles` module.

Existing apps are not affected.

## ui 1.12.0, data 1.2.0, permissions 1.3.0, cli 1.1.9 (2026-11-25)

`@telamonjs/ui`:
- `SignInForm`:
  - credentials sign-in through next-auth, with validation and a password toggle;
  - a same-origin `callbackUrl`;
  - `errorMessages` by error code, `onSubmit` and `onSuccess` overrides, `forgotPasswordHref`;
  - `identifierName`, `identifierType` and `identifierLabel` for username logins.
- `ForgotPasswordForm`: the success message never reveals whether the account exists.
- Admin building blocks:
  - `PermissionMatrix`: roles × permissions grouped by category, async per-cell toggle with rollback,
    read-only system roles, search and select-all per group;
  - `AuditChangesViewer`: shows a field diff, before/after or a raw payload, with secret keys masked.

`@telamonjs/data`:
- `createAuditInterceptor({ write, inject, resolveEntity, ignore, redact, user })` and `@SkipAudit()` in
  `./nest`: every successful, authenticated mutation becomes an `AuditEntry` for the app to store.
- The pure helpers `computeDiff`, `redactPayload` and `DEFAULT_REDACT_KEYS` (which includes `senha`).

`@telamonjs/permissions`:
- The Prisma fragment is now the RBAC core the apps share: `Role`, `Permission`, `RolePermission`,
  `UserRole`.
- `diffPermissionCatalog(catalog, rows)` syncs the permissions defined in code with the database.

`@telamonjs/cli`:
- The app template's sign-in page uses `SignInForm`.

## data 1.1.0, cli 1.1.8 (2026-11-25)

`@telamonjs/data`:
- New `@telamonjs/data/nest` entry point, with `@nestjs/common` as an optional peer. The root and
  `./prisma` entries stay dependency-free.
  - `PrismaExceptionFilter` catches only Prisma errors and maps them to HTTP:
    - P2002 → 409, with the conflicting `field`;
    - P2003 → 400;
    - P2025 → 404;
    - validation errors → 400;
    - P1000–P1003 → 503;
    - anything else → 500, logged.

    The body is `{ statusCode, message, error, field?, timestamp, path }`, and the messages can be
    overridden.
  - `HealthModule.forRoot({ checks, inject, path, decorators })` serves `GET /health`, which answers
    `{ status, timestamp, uptime, <check>: 'connected' | 'disconnected' }`, with 503 when a check is
    down.

`@telamonjs/cli`:
- The monorepo API template uses `PrismaExceptionFilter` and `HealthModule` instead of its own copies.
  Its Jest config also transforms the ESM `@telamonjs/*` packages.

## ui 1.11.0, auth 1.4.0, permissions 1.2.0 (2026-11-25)

`@telamonjs/ui`:
- The shell, breadcrumb, content tabs, page content and charts take their colors from the theme
  tokens, so dark mode needs no app overrides. Chart axes, grid and tooltip follow `--muted-foreground`,
  `--border` and `--background`.
- `ThemeToggle`, and `AdminShell` `themeToggle` to show it in the header. It uses next-themes, which
  `AppProviders` already mounts.
- `activeFilter(key, overrides?)`: an All / Active / Inactive toolbar filter preset.
- Date fields: `minDate` and `maxDate` accept `{ field, offsetDays? }`, relative to another field's
  value, and follow it as it changes.

`@telamonjs/auth`:
- Service-to-service API keys: `createApiKeyGuard`, the `staticApiKey` verifier (constant-time
  compare), `@AllowServiceToken()` with the JWT guard's `apiKey` option (session or key on a route),
  and `generateApiKey` / `hashApiKey`.

`@telamonjs/permissions`:
- `createPermissionChecker` (and the Nest guard) take `rolePermissions`, permissions granted by role and
  merged with the user's own, and `wildcard`, a permission that grants everything.

## ui 1.10.1 (2026-11-25)

`@telamonjs/ui`:
- Fix: the desktop "Filter..." field of `SubList` (the list inside a `crud` field) did not filter, and
  its pagination and column toggles did not update. The pieces were memoized on the TanStack table
  instance, which never changes identity.

## ui 1.10.0 (2026-11-25)

`@telamonjs/ui`:
- New `@telamonjs/ui/menu` entry point: `filterMenuByPermission` and the menu types, with no React or
  Next.js import, for menu configs in plain modules and their unit tests.
- `useCrudMutations` takes a `CrudConfig<T, TFormData, TResult>` directly, like `ListPage`.

## ui 1.9.0, auth 1.3.0, queue 1.4.1, cli 1.1.7 (2026-11-25)

`@telamonjs/queue` 1.4.1:
- Fix: 1.4.0 broke test runners that transpile the package to CommonJS (Jest + ts-jest in Nest apps)
  with "Cannot use 'import.meta' outside a module". `prom-client` is a static import again.

`@telamonjs/ui`:
- `arrayQueryFn(fetchAll, { searchFields, filterFields })` turns an endpoint that answers a plain array
  into a `queryFn`. It filters, searches (case- and accent-insensitive), sorts and pages in memory.
- `<PermissionsProvider can={...}>` gives the permission checker once. Every `ListPage` below it uses
  it for `permissions` and action `permission`, and `AdminShell` uses it for the menu. The config's own
  checker still wins.
- `permissions.export` gates the export menu.

`@telamonjs/auth`:
- `createJwtAuthGuard` has a protected `validateUser(user, payload, context)` hook for yes/no checks
  after `resolveUser`, such as user still active or session ended. `false` or a reason is a generic
  401, and the reason is logged. A thrown error propagates (5xx). The verdict can be cached per session
  token with `validateUserCacheTtlMs`.

`@telamonjs/cli`:
- The generated `AGENTS.md` points plain-array endpoints to `arrayQueryFn`, and the templates pin the
  latest packages.

## ui 1.8.0, cli 1.1.6 (2026-11-25)

`@telamonjs/ui`:
- `queryFn` takes `ListQueryParams` (new exported type). This is what `ListPage` actually passes: one
  `sortBy` column as a string, filters under `filters`. An API client typed `sortBy?: string` fits
  directly (`queryFn: api.list`), with no `asQueryFn`. `ListQueryState.params` (given to
  `toolbarContent` and `onExport`) now carries the same string `sortBy` instead of an array.
- `CrudConfig` takes a third generic, `TResult`, for what create and update resolve in `data`, for
  example `CrudConfig<Row, Form, { id: string }>` for actions that return only the id. It defaults to
  the entity, so typed `onSuccess` callbacks are unchanged.
- Upgrading: code that calls `queryFn` itself and typed its parameter `PaginationParams` (for example a
  `withExternalFilters` helper) types it `ListQueryParams` instead.

`@telamonjs/cli`:
- The generated `AGENTS.md` documents `ListQueryParams` and `TResult`.

## ui 1.7.0, cli 1.1.5 (2026-11-25)

`@telamonjs/ui`:
- `ListPage` gets a `header` slot for bars, alerts or status panels above the toolbar. In the embedded
  and infinite-scroll layouts it keeps its own height, the table fills the rest and the footer stays
  at the bottom. No wrapper is needed.
- `CrudConfig` accepts shapes apps cast with `as any` today:
  - `getForEdit` may resolve the entity itself;
  - a create dialog's `defaultValues` may carry form-only keys;
  - `headerConfig.iconColor` and `gradient` may be functions of the record (they were ignored before
    and now work);
  - a `crud` field's `listFields` takes sub-list columns (`{ header, accessorFn }`).

`@telamonjs/cli`:
- The generated `AGENTS.md` points `queryFn` adapters to `asQueryFn`.

## ui 1.6.0, queue 1.4.0, cli 1.1.4 (2026-11-25)

`@telamonjs/ui`:
- Menu items take `permission` (any of the listed permissions grants), and `AdminShell` takes `can`.
  With it, the sidebar and the command palette show only what the user may open. The breadcrumb
  still labels routes from the full menu. `filterMenuByPermission(menu, can)` is exported for custom
  shells.
- `framer-motion` and `@prisma/client` are no longer peer dependencies. `DashboardFullscreen` fades in
  with CSS.

`@telamonjs/queue`:
- New `@telamonjs/queue/metrics` entry point for `QueueMetrics` and `OptimizedQueueMetrics`. The root
  re-export still works but is deprecated.
- Importing the root, `./monitoring` or `./metrics` no longer loads `prom-client`. It loads when a
  metrics collector is constructed.

`@telamonjs/cli`:
- Generated apps no longer install `framer-motion`, and the templates pin the latest packages.

## data 1.0.1, queue 1.3.3, permissions 1.1.1, auth 1.2.1, ui 1.5.1 (2026-11-25)

Security and correctness fixes. No API changes.

`@telamonjs/data`:
- `createCachedPaginatedService` with `visibility` keys the cache per user. Before, one user could be
  served another user's cached page and filter options.
- `?page=abc` and other non-finite paging values fall back to page 1 and the default page size instead
  of reaching Prisma as `NaN`.
- `buildIncludeClause` no longer mutates the shared `config.include`. Filter options are counted with
  `groupBy` in the database instead of loading every row.

`@telamonjs/queue`:
- `createDashboardRouter` enforces `auth`. `auth.enabled` without a username and password throws at
  startup instead of serving the board unprotected.
- `startDashboard` no longer installs a SIGTERM handler that exited the process. It returns the app with
  the HTTP `server` attached, so the app can close it from its own shutdown.
- The HTTP routes reject an invalid `limit`, `offset`, `state` and invalid config bodies with 400, and an
  unknown job with 404, instead of loading a whole set or answering 500.
- `isValidCronPattern` uses BullMQ's own cron parser, so it accepts names such as `MON-FRI`.
- An empty `readPermission`/`writePermission` list throws at boot.

`@telamonjs/permissions`:
- An empty permission list denies: `canAll(user, [])`, `canAny(user, [])` and a guard that sees `[]`.
  `@Permissions()` with no clause throws when it is applied.

`@telamonjs/auth`:
- The Nest guard warns once when it accepts an impersonation token without `isImpersonationActive`,
  because such a token can't be revoked before it expires.

`@telamonjs/ui`:
- A paginated `ListPage` (`infiniteScroll: false`) honors `defaultPageSize`, `defaultSortBy` and the
  `urlSync` link. Before, it started at 10 rows with no sort.
- With `urlSync`, Back/Forward and links to the same page update the list instead of keeping the
  previous page, sort and search.

## ui 1.5.0 (2026-11-25)

`@telamonjs/ui`:
- New `useUrlFilters(defs, { omit, fixed })` hook: builds the `ListPage` "Filters" panel from filter
  definitions (`'options'` with a local list or a server `load` and `dependsOn` cascades, `'dateRange'`,
  `'text'`), with the URL as the single source of truth. Returns `filtersPanel`, `activeFilters`,
  `onClearFilters`, the stable `values` for `config.query`, and `params`.
- The "Filters" popover stays open while the person works in it (typing in a field, or a selector or
  calendar opened from it). Hovering in and out still closes it.

## queue 1.3.2 (2026-11-25)

`@telamonjs/queue`:
- `FlowProducer.add()` validates every node's merged options, like `add()` and `addBulk()`.
  Invalid options throw `InvalidJobOptionsError` before any job of the flow is added.

## ui 1.4.5 (2026-11-25)

`@telamonjs/ui`:
- `@telamonjs/ui/server` and the pagination types now re-export `@telamonjs/data`. Names and
  behavior are unchanged.
- With infinite scroll, `urlSync` keeps `page` and `pageSize` out of the URL. A link with
  `pageSize=20` used to keep 20 in the URL while the list loaded 50.

## data 1.0.0

New package `@telamonjs/data`: the server half of a list, with no dependencies. It has the
`ListPage` wire contract, the sort and paging sanitizers (`resolveSort` reads both sort wire
formats), and a Prisma adapter at `@telamonjs/data/prisma` (`orderBy`, scope-safe `where`,
`createPaginationContext`). NestJS and plain Node APIs can use it without installing React.

## ui 1.4.4 (2026-11-24)

`@telamonjs/ui`: a `ListPage` with `urlSync` opens a link in the state it carries. `page`,
`pageSize`, the sort and `search` in the URL now win over the config defaults; before, they were
only written, so a reloaded or shared link fell back to the defaults.

## ui 1.4.3 (2026-11-24)

`@telamonjs/ui`: a `ListPage` with `urlSync` opened from a link that already carries `pageSize`
and the sort keeps them in the URL. 1.4.1 rewrote them to the defaults.

## ui 1.4.2 (2026-11-24)

`@telamonjs/ui`: exports drop a known extension (`.csv`, `.xls`, `.xlsx`, `.pdf`) from
`exportFilename`, so `'report.csv'` exported as Excel saves `report_<date>.xlsx`.

## ui 1.4.1 (2026-11-24)

`@telamonjs/ui`: a `ListPage` with `urlSync` no longer calls `router.replace` in a loop when
`urlFilters` is passed inline or omitted. `useUrlSync` also skips any navigation that would not
change the query.

## queue 1.3.1 (2026-11-24)

`@telamonjs/queue`: `GetActorFn` accepts a callback typed with the app's own Express 4 or 5
`Request`, through the new minimal `ActorRequest` type.

## ui 1.4.0 (2026-11-24)

Dependency refresh, lighter export peers, an opt-in sort wire format and the fixes the new tests
found; each package's `CHANGELOG.md` has the details.

- `@telamonjs/ui` 1.4.0:
  - **Exports:**
    - Excel is written in-house: the `xlsx` peer and its CVEs are gone, and the header row is
      really bold.
    - CSV no longer needs `papaparse`.
    - `jspdf`/`jspdf-autotable` are optional peers loaded only for PDF; a missing peer shows a
      localized message instead of breaking the build (webpack and Turbopack).
    - `exportToExcel`/`exportToPDF`/`exportTableData` now return a promise.
  - **Sorting:**
    - `list.sortParam: 'path'` (opt-in) sends the column's data path (`customer.name`) instead of
      the TanStack id (`customer_name`); it becomes the default in the next major.
    - The server helpers read both forms, sort by relation counts (`_count.x`), and take
      snake_case fields listed in `sortableFields`.
  - **Row actions:** `display.mode: 'auto'` moves every action into the menu on small screens.
  - **Fixes:**
    - a required `0` blocked form submits;
    - `validateAll` stopped at the first form;
    - a freshly loaded form counted as dirty;
    - dispatch-job array fields were sent as strings.
  - **Queue dashboard:**
    - keyboard-accessible event timeline with working retry/remove;
    - a "Recurring" badge only on scheduler iterations;
    - Escape closes the queue modals.
  - **Charts:** the tooltip and legend use recharts' own types; `formatter`'s fifth argument is the
    tooltip payload, as recharts documents.
  - **Dependencies:** runtime dependency ranges refreshed, recharts 3.11 among them.
- `@telamonjs/queue` 1.3.0: `FlowProducer.add()` returns the created flow, and flows apply the job
  class and manager default options.
- `@telamonjs/logger` 1.1.0:
  - opt-in browser transport (batched, `sendBeacon` on hide, no PII by default);
  - `audit()` entries are no longer dropped by the level filter;
  - BigInt and circular context values no longer throw.
- `@telamonjs/cli` 1.1.3:
  - templates drop `xlsx`/`papaparse` and start on ui ^1.4.0;
  - `db dump`/`db restore` report pg failures instead of hiding them.

## ui 1.3.1 (2026-11-24)

`@telamonjs/ui`: `ConfirmActionDialog` (and `confirmDialog.inputs`) focuses the first input on
open; without inputs, focus still starts on Cancel.

## ui 1.3.0 (2026-11-24)

More consumer-driven additions; `packages/ui/CHANGELOG.md` has the details. Everything is opt-in,
except the paginated export fix noted below.

- `@telamonjs/ui` 1.3.0:
  - **`QueryErrorState`:** a public error state with a pending "Try again", for screens with their
    own `useQuery`. View and edit dialogs use it and gain a working retry.
  - **ListPage export:**
    - `list.exportAll` exports every matching row through the config's own `queryFn`, with
      progress, cancel and a row cap.
    - `list.onExport(state, format)` hands the export to the app (for example to the server).
    - `fetchAllPages` is public.
    - The paginated list's headerless CSV export is replaced by the regular Excel/CSV/PDF menu.
  - **`CrudConfig.permissions`:** a development warning when nothing can check them, and an opt-in
    `failClosed`.
  - **Confirm inputs:**
    - `minLength`/`maxLength` with a live character count;
    - date `min`/`max`;
    - `{ value, label }` options;
    - `placeholder`, `description`, `rows`, `suggestions`, `inputMode`, `autoComplete`;
    - opt-in `disableUntilValid`.
- `@telamonjs/cli` 1.1.2: scaffolded apps start on ui ^1.3.0.

## ui 1.2.1 (2026-11-24)

`@telamonjs/ui`: queue Real-time timeline rows no longer overlap when a job label is long; the
label truncates and the rows are measured instead of pinned to a fixed height.

## ui 1.2.0 (2026-11-24)

Driven by consumer feedback on 1.1; each package's `CHANGELOG.md` has the details. Everything new
is opt-in, and nothing breaks.

- `@telamonjs/ui` 1.2.0:
  - Fixes:
    - Clicking inside a row action's confirm dialog no longer triggers the row click, which used to
      open the view dialog behind it and lock the confirm buttons. Clicks on links and form fields
      inside a row no longer trigger it either.
    - A deep-linked dialog (`?view=`) no longer reopens on the first Escape when permissions load late.
    - Multi-section forms without tabs have spacing between sections.
    - Horizontal bars round their end.
    - The queue Real-time tables fit their panel.
    - pt-BR accents in the queue dispatch dialog.
  - `ConfirmActionDialog`:
    - caller-controlled `pending`/`pendingText`, `confirmDisabled` and a free `body` slot;
    - ReactNode titles and descriptions;
    - `date` inputs and per-input `validate`, which also work in `confirmDialog.inputs`.

    Local copies migrate by renaming their body `children` to `body`.
  - Lists that can't create show a neutral empty-state message.
  - `JobDetailPage` and the queue toasts use `jobLabel`/`moduleLabels`.
  - The `next-auth` peer accepts `^5.0.0-beta.20`.
- `@telamonjs/queue` 1.2.0: job contracts take a short `label`, served as `displayName` before
  `description`.
- `@telamonjs/cli` 1.1.1: scaffolded apps start on ui/queue ^1.2.0.

## 2026-11-24

Minor release driven by what consumer apps had to work around; each package's `CHANGELOG.md`
has the details. Everything is opt-in: apps that don't use the new options see no change, except
where noted below.

- `@telamonjs/ui` 1.1.0:
  - `CrudConfig.permissions` gates the New button, row actions, dialogs and section saving, and
    takes a `can()` that understands bypass roles.
  - Public `ConfirmActionDialog` that stays open while the action runs, and `confirmDialog.inputs`
    are rendered and passed to the handler. A failed confirmed row action now keeps the dialog
    open for a retry.
  - `form`/`validation` are optional for read-only lists, `toolbarContent` can receive the list
    query, and filters take an explicit `allValue`.
  - The view dialog footer follows the row actions' rules.
  - Queue dashboard: `moduleLabels`, `jobLabel` and the job contract's `displayName`; the group
    order is now the same in both tabs.
  - `maskType` presets (cpf/cnpj/cep), textarea `rows`, StatCard tooltips, BarChart axis props,
    `CalendarWithEvents.onMonthChange` and `ReportTable.showFooter`.
  - Form grids collapse to one column on small screens, and dialogs close after the list refetch.
- `@telamonjs/auth` 1.2.0: the JWT guard's `secret` can be resolved per request, and
  `createException` lets the guard throw the app's own exception classes.
- `@telamonjs/permissions` 1.1.0: `createException` and an `onDenied` hook.
- `@telamonjs/queue` 1.1.0:
  - Dead-letter queue retention (`maxAge`/`maxLen`, `purgeOlderThan`).
  - The scheduler reconciler uses BullMQ job schedulers and migrates legacy repeatables on its
    first pass.
  - express 4 and 5 are both supported.
- `@telamonjs/cli` 1.1.0: `telamonjs link` / `telamonjs unlink` replace the per-app link-mode
  scripts.

## 2026-11-23

Hardening release across every package; each package's `CHANGELOG.md` has the details.

- `@telamonjs/ui` 1.0.4: server pagination always combines `baseWhere`, visibility rules and
  search with `AND` (a scope rule could be dropped), sort input is validated (new
  `sortableFields`), "…" menu actions honour `confirmDialog`, and the queue real-time tab
  stops polling every 2 s while SSE is connected or the tab is hidden.
- `@telamonjs/auth` 1.1.1: API-issued tokens carry `authTime`/`accessAt`, the session callback
  is typed against the app's session, and the `@auth/core` peer accepts `<1`.
- `@telamonjs/permissions` 1.0.2: 401 for a missing user, a generic 403 message, and an opt-in
  `failClosed` mode with `Public()`.
- `@telamonjs/logger` 1.0.2: `format: 'json'` is honoured and chalk is gone (no runtime
  dependencies).
- `@telamonjs/queue` 1.0.2: `QueueHttpModule.forRoot` takes `readPermission`/`writePermission`,
  and reconciler read errors are logged.
- `@telamonjs/cli` 1.0.3: scaffolded apps use `@telamonjs/auth`, and the link-mode git hooks no
  longer relink after every commit.

## cli 1.0.2 (2026-11-19)

`@telamonjs/cli`: the monorepo template's link mode switches back to the committed or latest
published `@telamonjs/ui` range, never to an unpublished local version.

## 1.0.3 (2026-11-19)

`@telamonjs/ui`: `ModernSidebar` no longer causes a hydration mismatch for users who saved
the compact sidebar; the preference is read after hydration.

## 1.0.2 (2026-11-19)

Tagged but not published to npm: 1.0.3 includes it.

`@telamonjs/ui`: `react-grid-layout` is a dependency instead of an optional peer, so apps
that do not use `DashboardGrid` no longer fail to build with "Module not found".

## 1.0.1 (2026-11-19)

First public release:

- `@telamonjs/ui` — CRUD framework (CrudConfig + TanStack Query), 36-type field
  system, rich dialogs (View/Edit/Create, ViewPortalDialog with inline
  per-section editing, unsaved-changes guard), app shell, dashboards, charts,
  i18n (pt-BR/en/es via next-intl)
- `@telamonjs/auth` — NextAuth v5 ↔ NestJS session bridge
- `@telamonjs/permissions` — RBAC with token-materialized permissions
- `@telamonjs/logger` — structured logging with audit/perf extensions
- `@telamonjs/queue` — BullMQ engine with config-driven jobs, scheduler reconciler
  and Bull Board
- `@telamonjs/cli` — app scaffolding, CRUD generation from a Prisma schema and a
  convention linter
