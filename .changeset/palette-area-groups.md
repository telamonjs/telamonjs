---
'@telamonjs/ui': minor
---

The command palette groups screens by area. In the rail layout of `AdminShell` each area is now a group with its own heading and the items show only their own title (before: everything under "Navigation", as `Area > Item`); typing the name of an area or of a menu group still finds its items. In your own `CommandPalette`, `group` on an item sets the heading. Two items with the same title no longer light up together, and clearing the search brings back the original order. The sidebar layout keeps its labels.
