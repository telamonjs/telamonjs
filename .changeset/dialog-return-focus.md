---
'@telamonjs/ui': patch
---

Closing a dialog, sheet or confirmation that was opened without a trigger (a row click, a link, state) returns the focus to the element that had it, instead of leaving it on the page. When that element went away with its own menu or dialog, the focus goes to the button of the menu, or to what opened the first dialog. A dialog with a `DialogTrigger` still returns to it, and an `onCloseAutoFocus` that calls `preventDefault()` still decides.

The rail layout of `AdminShell` does the same: closing the menu on a phone returns to its button, and closing the panel opened over the page returns to the button of its area.

`CommandPalette` opens with Caps Lock on, and its shortcut no longer answers to Shift (as in `AdminShell`).
