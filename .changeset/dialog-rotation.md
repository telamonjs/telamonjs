---
'@telamonjs/ui': patch
---

Turning a phone sideways with a dialog open no longer loses what was typed. Create, edit and view dialogs, `DialogFrame` and `SplitDialogFrame` decide between full screen and centered when they open, and keep it until the next opening. A dialog that opened centered stays usable on the narrow screen: `SplitDialogFrame` stacks its panels and the footer of the view wraps. On a phone, a map that fills its box (`absolute inset-0`) stays in the box of `SplitDialogFrame` instead of covering the header, the fields and the footer.
