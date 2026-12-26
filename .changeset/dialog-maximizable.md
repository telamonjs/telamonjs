---
'@telamonjs/ui': minor
---

`maximizable: true` in `dialogs.view`, `dialogs.edit` and `dialogs.create` puts a button beside the close button that makes the dialog fill the screen, and back. Also a prop of `ViewDialog`, `EditDialog`, `CreateDialog` and `ViewPortalDialog`. What was typed stays, every opening starts in the normal size, and a phone has no button. Off by default.

In pt-BR, the button that leaves the full screen now reads "Sair da tela cheia", also in the page header (`AdminHeader`, `DetailHeader`), where it was "Sair do fullscreen": a test that finds it by that name needs the new one.

A `renderHeader` leaves `var(--dialog-nav, 0px)` free at its right for it, as it does for `navigation`.
