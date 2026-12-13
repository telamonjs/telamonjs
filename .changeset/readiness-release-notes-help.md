---
'@telamonjs/ui': minor
---

New `ReadinessChecklist` in `@telamonjs/ui/business`: a verified go-live checklist grouped by area, with a percentage over the checks that count (not used, not applicable and optional checks are left out), "N of M", failing and blocking checks first, relative check times, estimated minutes and optional "not used" / "count again" actions.

`DetailAlert` gains `items` (a short list of `{ id, title, href? }`, links when `href` is set) and `max` (default 3, then "and N more"); with `items` the alert has `role="status"`, so it works as a blocking-items banner at the top of a page. New type `DetailAlertItem` in `@telamonjs/ui/detail`. Without `items` the alert renders as before.

New `ReleaseNotesToast` and `ReleaseNotesList` in `@telamonjs/ui/business`. The toast is a small non-modal notice in the bottom corner when there are entries dated after `seenAt`: it waits while any dialog is open, shows at most once per browser session (`storageKey` in sessionStorage), closes with Esc, and calls `onDismiss` ("Later", X, Esc) or `onOpen`. The list groups entries by day without time-zone shift, with a badge per kind, "New" on unseen entries and links.

New `useActiveNavigation()` in `@telamonjs/ui`: `{ areaId?, href? }`, the rail layout's active area and item by the rule the rail uses (respecting `navigation.activeAreaId` / `activeHref`), provided to the shell's content and `headerActions`; `{}` outside the rail layout. The default `AdminShell` output is unchanged. New `HelpDrawer` in `@telamonjs/ui/business`: a right-side drawer opened by a URL param (`param`, default `'help'`; closing removes it) with the articles `getArticles(key)` returns under "On this screen", an optional `extraTab`, structured articles (summary, steps, tips, related links, review day) and `onRead` for "Mark as read". `SheetDescription` is now exported from `@telamonjs/ui`.
