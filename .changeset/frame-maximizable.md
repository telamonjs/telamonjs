---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`DialogFrame` and `SplitDialogFrame` take `maximizable`: the button beside the close button that makes the dialog fill the screen and back, as in the view, create and edit dialogs. Off by default. What was typed stays, every opening starts in the normal size, and there is no button on a phone, not even with `forceDesktopMode`. The default header and a `DialogHeaderContent` leave the room for it; another `renderHeader` does it with `paddingRight: 'var(--dialog-nav, 0px)'`.
