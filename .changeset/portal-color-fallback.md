---
'@telamonjs/ui': patch
---

`AdminPortal`/`ContentPortal` and the stat and quick-action cards fall back to blue for a color outside the card palette. Before this, a section color from an untyped config, such as `teal`, threw "Cannot read properties of undefined" and took the page down.
