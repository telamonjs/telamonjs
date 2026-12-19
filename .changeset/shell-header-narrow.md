---
'@telamonjs/ui': minor
---

`AdminShell` top bar fits narrow screens: below `sm` the rail layout's search becomes an icon button, and the new `HeaderAction` (for each item of `headerActions`) drops its label to the icon below `sm` (kept as `aria-label` and tooltip) and, with `priority='low'`, moves into a "⋯" menu while the bar does not fit. A collapsing ListPage toolbar now measures the row after the counter, Export and Refresh left it, so it no longer turns the status buttons into a dropdown when the row already fits.
