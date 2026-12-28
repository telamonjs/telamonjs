---
'@telamonjs/ui': minor
---

A `BulkAction` with `preview` now uses its `confirmDialog`, which was ignored: the preview dialog takes `title`, `subtitle`, `icon`, `iconColor`, `confirmText` and `cancelText` from it, and keeps `summary` as the description. An action that already had both changes its look: remove `confirmDialog` to keep the old one.

- `confirmText` and `cancelText` may be functions of the rows ("Accept 2 proposals"), with or without `preview`.
- With `preview`, the functions get only the rows that will run, and are not called when every row is blocked.
- `description` is optional.
