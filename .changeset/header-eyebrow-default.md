---
'@telamonjs/ui': minor
---

`AdminHeaderDefaultsProvider` takes `eyebrow`: the line above the title of every page-level `AdminHeader` and `DetailHeader`. A header's own `eyebrow` replaces it, `eyebrow={null}` hides it, and nested headers never repeat it. `DetailHeader` now takes `eyebrow` too.
