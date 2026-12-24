---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

Form sections side by side: `column: 1 | 2` on a section of `form.sections` puts them in two columns when the dialog or the page is wide enough (its own width, not the screen's), and in one column otherwise. The order on screen, of Tab and on a phone is always the one defined. A section without `column` keeps the full width where it is, and when `visibleWhen` empties a column the other takes the whole width. A form with columns does not switch to tabs by itself past 20 fields; with `useTabs: true` the columns are ignored, with a warning in development.
