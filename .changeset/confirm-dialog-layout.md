---
'@telamonjs/ui': minor
---

`ConfirmActionDialog`:

- Fixed: with many inputs the buttons left the screen. The dialog is now at most 90% of the screen high and only its middle scrolls; the title, the error and the buttons stay in sight. Any other `AlertDialogContent` taller than that scrolls as a whole.
- A refused confirm moves the focus to the first failing input.
- New `size` (the names of the other dialogs), `grid` with `span` in each input, `bodyAfterInputs`, `footerNote`, and `type: 'password'` in `inputs`. `size` and `grid` also work in the `confirmDialog` of a row action.
