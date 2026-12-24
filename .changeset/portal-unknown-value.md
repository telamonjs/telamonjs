---
'@telamonjs/ui': patch
---

`ContentPortal` (also `AdminPortal` and `defaultSection` of `ViewPortalDialog`): a controlled `value` that matches no tab shows the grid instead of an empty section, as `defaultValue` already did. The value is not changed, so the section opens when its tab arrives later.
