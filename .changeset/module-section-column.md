---
'@telamonjs/cli': minor
---

`generate module`: `form.sections[].column: 1 | 2` puts sections of the form side by side in a wide dialog (needs the `column` of form sections in `@telamonjs/ui`). Its fields follow the width of the column, so these sections come without `grid`. Refused together with `form.tabs: true`. Nothing changes in modules that do not use it.
