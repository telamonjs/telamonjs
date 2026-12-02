---
'@telamonjs/cli': minor
---

`generate module`: `detail.defaultTab` opens a rail hub (`detail.layout: 'rail'`) on a section, e.g. `'data'`, instead of the "All sections" launcher, which stays on the rail at `?tab=all`. It must name a declared tab or a sub-resource's, is refused with `layout: 'tabs'` (the lowest-order tab already opens first) and next to a tab named `all`. The generated page passes it to `useTabUrlSync`, so an app using it needs the `@telamonjs/ui` minor released with this version.
