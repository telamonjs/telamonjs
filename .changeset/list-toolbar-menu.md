---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`toolbarMenu` on `ListPage`: items of the app (`DropdownMenuItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`) in the "⋯" menu of the list's toolbar, after the list's own. With it the menu always shows, on a desktop and on a phone, with `enableExport` or not, and Export and Refresh are inside it. `ExportMenu` takes `itemsAfter`, the items below its formats.
