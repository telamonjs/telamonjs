---
'@telamonjs/ui': minor
---

The actions of `DetailHeader` and `AdminHeader` no longer push the title out of the row. When they would leave it less than a readable width, those wrapped in `<HeaderAction priority="low">` move into a "⋯" menu and come back once there is room; the main action, at the default priority, stays visible. Actions that are plain nodes stay in the row and wrap onto another line when needed.
