---
'@telamonjs/ui': minor
---

Rail navigation: an opt-in `layout: 'columns'` for `AdminNavigation`. On desktop the rail runs the full height, the logo sits above the area panel, and the collapsed panel stays as a 64px column of item icons (tooltips, badges, the expand button) instead of opening as an overlay; the footer's start block follows the columns. `footerStart` also accepts a function that receives `{ collapsed }`. The default `'bar'` layout is unchanged.
