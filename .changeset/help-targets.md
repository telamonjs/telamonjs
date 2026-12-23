---
'@telamonjs/ui': minor
---

"Show on screen" in `HelpDrawer` reaches more of the page:

- `showHelpTarget` no longer answers "hidden" for a visible button that opens something closed, such as the `ListPage` Filters button, a select, a "⋯" menu, or a tab that is not the open one.
- The label stays left of the collapsed drawer instead of running under it.
- New `helpTarget` on `TabToolbar.PeriodSelector`, `ExportMenu` and row actions (`ActionConfig`), and `export` in the list's `toolbar.helpTargets`. A row action's target points at the first row in view that has the action, or at that row's "⋯" button when the action is in the menu.
- `ContentTabs` renders `TabItem.helpTarget` in the default variant too.
- A target inside a scrolling box is scrolled into view when that box hides it.

With `extraTab.search`, the drawer's header no longer repeats the search as a second button: a click on the search tab opens it and focuses its input.
