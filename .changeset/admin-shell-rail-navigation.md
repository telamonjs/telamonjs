---
'@telamonjs/ui': minor
---

`AdminShell` gets an opt-in `navigation={{ mode: 'rail', areas }}` layout: an icon rail of areas (tooltips, tone badges, Alt+1..9), a collapsible area panel with a Work / Configure switch (Ctrl+B, saved in `localStorage`, an overlay while collapsed), a top bar with the logo, search and `headerActions`, an optional footer, and a drawer below `lg`. The rail colors come from `--rail-background` / `--rail-foreground`. New types `AdminNavigation` and `NavigationArea`; `MenuItem` gets an optional `badgeTone` (`'warning' | 'info'`), used by the rail panel. Without `navigation` the shell renders exactly as before.
