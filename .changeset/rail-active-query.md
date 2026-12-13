---
'@telamonjs/ui': patch
---

Rail navigation: an item `href` with a query (`/hub?tab=a`) is active only when the URL carries those params, so sections of one page that differ by `?tab` no longer share or lose the highlight. Without them, the first such item of the path is active.
