---
'@telamonjs/ui': minor
---

Consumer gaps, round one:

- `ConfirmActionDialog` (and `ConfirmDialogConfig`) take `variant: 'success'`, a green confirm
  button. While closing, the dialog keeps the title, description and button labels it had open,
  so an app that clears its state on close no longer flashes the default title.
- `AuditChangesViewer` shows booleans as a localized "Yes" / "No" instead of `true` / `false`.
- Export: `ExportColumn` takes `format(value, row)` and `width`; a list column takes the same as
  `meta.exportFormat` / `meta.exportWidth`. `exportToCSV` / `exportToExcel` / `exportToPDF` (and so
  `ExportMenu` and the ListPage export) write the formatted value in all three files; the width
  fixes the Excel column, in characters (CSV and PDF ignore it).
- `AdminShell` takes `sidebarFooter` and `logoClassName` (forwarded to `ModernSidebar`) and
  `commandPlaceholder` for the command palette search.
