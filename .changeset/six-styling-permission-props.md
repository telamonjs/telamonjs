---
'@telamonjs/ui': minor
---

New optional props, each replacing a local workaround:

- `StatCard` `tone`: colors the card by status tone and wins over `color`, which is now optional.
- `Progress` `tone` and `indicatorClassName`: color or style the bar itself.
- `TabItem` `permission`: the tab shows only when the `PermissionsProvider` grants it, in `ContentTabs`, `AdminTabs`, `ContentPortal` and `AdminPortal`. A URL or default that names a denied tab opens the first tab left (the launcher, in a portal), and the denied content is never mounted.
- `SemanticCard` `bodyClassName`: styles the div around the children.
- `BarChart` `maxBarSize` and `tickFontSize`.
- `AuditChangesViewer` `unredactKeys`: shows exact keys that the built-in redaction masks by accident, such as `tokensIn`. Every other key stays masked.

`ContentTabs` with `onValueChange` but no `value` now changes tab in the default variant too, as the other variants already did.
