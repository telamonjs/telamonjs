---
'@telamonjs/ui': patch
---

Popovers no longer freeze the page on touch devices. A tap no longer counts as a hover (it used to open hover
popovers with no click), and popovers inside a `Dialog` or `Sheet` stay non-modal, so nothing outside them stops
responding. A mouse hover still opens hover popovers before any click, and lists inside dialogs keep scrolling
by touch and by wheel.
