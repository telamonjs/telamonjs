---
'@telamonjs/cli': patch
---

A link to a tab the person may not see (`/admin/orders/1?tab=payments`) no longer keeps that name in the address of a generated detail page: the page shows the first tab they may see (the launcher with `detail.layout: 'rail'`) and the address follows it, without a history entry. While the session loads the link stays as it came.

The page now hands each tab's `permission` to `AdminTabs` / `AdminPortal` instead of filtering the tabs itself, so the check is the app's `PermissionsProvider` (every generated app mounts it in `LayoutProviders`). An app that removed the provider would show every tab: put it back before regenerating.

Regenerate the modules to get it. It needs `@telamonjs/ui` 1.74.0 or later in the app.
