---
'@telamonjs/ui': minor
---

Pinned items in the command palette: `pinned` (ids or hrefs, in the order you want) puts them in a first group, "Pinned", while nothing is typed, and does not repeat them below. In the shell, `commandPalette={{ pinned }}` on `AdminShell`. Items that do not exist or that the user may not see are skipped. The app stores each user's choice; there is no pin button.
