---
'@telamonjs/ui': minor
---

`PermissionMatrix` can scope a granted permission to a level: pass the catalog in `levels`, the values each permission accepts in `PermissionMatrixPermission.levels`, the current one through `level` and save with `onLevelChange` (optimistic, busy, rollback and toast on rejection, like `onToggle`). Granted cells of a leveled permission show a small select of its allowed levels, or the level as text when read-only. New type `PermissionMatrixLevel`. Matrices without `levels` are unchanged.
