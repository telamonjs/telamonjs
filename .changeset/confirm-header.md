---
'@telamonjs/ui': minor
---

A confirmation can have the header of the other dialogs: a tinted band with an icon, the title, a subtitle and a close button, and a grey footer.

- `ConfirmActionDialog` and the `confirmDialog` of an action take `icon` (turns it on), `iconColor` and `subtitle`. The color comes from `variant` (red, green or blue); `iconColor` changes the header and never the button. The delete of the view dialog follows the one of the row (`ViewDialog`: `deleteConfirmation`).
- `<DialogDefaultsProvider confirmHeader='tinted'>` turns it on for the whole app, the library's own confirmations included, with an icon by `variant` and a trash can for deletions. There, a row delete without a `variant` of its own (`confirmDialog: true`) is red, button included. `icon: null` leaves one plain.

Without them nothing changes on the screen. The confirmations of the view dialog, unsaved changes, sub-lists, bulk actions and the jobs screen now are a `ConfirmActionDialog`: their buttons gained the test ids `modal-cancel` and `modal-confirm`, and a test that mocks `alert-dialog` may need the real one. `description` renders in a `<div>` instead of a `<p>`, so it takes block elements.
