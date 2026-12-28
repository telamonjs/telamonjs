---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The footer of the view dialog:

- `footer: 'start' | 'end'` on an action of `actionsConfig.custom` puts it in the footer of the dialog too (`dialogs.view`, with `renderContent` or `portal`), at the left or at the right, with the `permission`, `visible`, `enabled`, `tooltip`, `confirmDialog` and progress of the row. The list and the record are read again when it succeeds. On a phone the buttons are 44 px high and go to another line when they do not fit.
- `footerClose` on `dialogs.view` (also a prop of `ViewDialog` and `ViewPortalDialog`, and of `DialogDefaultsProvider` for the whole app) shows "Close" in the footer even with nothing to edit or delete: `true` always, `'desktop'` always but on a phone, which has the close button of the header. The default, `false`, is what it was.
- `ViewDialog` takes `footerActions`, as `ViewPortalDialog` already did; `CrudViewDialog` takes `row`.
