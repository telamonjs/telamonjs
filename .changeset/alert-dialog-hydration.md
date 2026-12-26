---
'@telamonjs/ui': patch
---

An `AlertDialog` or a `ConfirmActionDialog` that is open when the page loads no longer causes a hydration error, after which React drew the whole page again.
