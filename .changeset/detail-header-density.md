---
'@telamonjs/ui': minor
---

`DetailHeader` takes `density`, passed to `AdminHeader`: `'compact'` is one slim row (about 50 px) with the title, the badges, the stats and the subtitle.

In a compact page header (`AdminHeader`, `DetailHeader`) the badges keep their size and the title and the description truncate; on a phone the badges wrap under the title.

Default change in every page header (`AdminHeader`, `DetailHeader`): the `HeaderAction priority='low'` actions also move into the "⋯" menu when the row would wrap the badges under the title, not only when it would squeeze the title. Headers without low-priority actions keep their layout.
