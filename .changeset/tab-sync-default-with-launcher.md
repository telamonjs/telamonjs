---
'@telamonjs/ui': minor
---

`useTabUrlSync` accepts `defaultTab` together with `allowNone: true`: a URL without `?tab` (or with an unknown one) opens that tab, and the no-tab stage (a portal's "All sections" launcher) is written and read as `?tab=all`, so `setTab(null)` no longer bounces back to the default. `all` is reserved as a tab value in this mode. Without `defaultTab`, `allowNone` behaves exactly as before.
