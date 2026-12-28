---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

Two options for a form with `useTabs`, on `dialogs.create`, `dialogs.edit`, `CreateDialog`, `EditDialog`, `AdminForm`, `CreateForm` and `EditForm`:

- `tabsVariant: 'underline'`: the tabs with a line under the active one, the look of `ContentTabs` and `AdminTabs`.
- `tabsNavigation: false`: no Previous, Next and dots in the footer, only Cancel and the submit button. An error still opens its tab.

`formTabsVariant` and `formTabsNavigation` on `DialogDefaultsProvider` set them for the whole app. Without them nothing changes.
