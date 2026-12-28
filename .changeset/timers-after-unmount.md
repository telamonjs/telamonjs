---
'@telamonjs/ui': patch
---

`MultiSelect` and `DetailPage` leave no timer running after they unmount (the screen reader announcement, the 2 s of "Copied!"). Copying a field again starts the 2 s again.
