---
'@telamonjs/ui': minor
---

`useReturnFocus` is public: a window that an app builds directly on Radix returns the focus to what opened it, as `Dialog`, `Sheet` and `AlertDialog` do. Pass its `onCloseAutoFocus` to the Radix `Content` and render its `openerMarker` inside. In Safari, where a click does not focus a button, all of them now return the focus to the clicked button.
