---
'@telamonjs/ui': minor
---

`StatCard` takes `href` and `permission`: the card renders as a real link (Ctrl/Cmd+click and middle click open a new tab, keyboard focus), and when the `PermissionsProvider` checker denies `permission` it renders as a plain card. A KPI that opens a filtered list no longer needs a wrapper link.
