---
'@telamonjs/ui': minor
---

- `SemanticCard` takes `action`: a button or link at the right of the title's line, outside the heading.
- `StatusBadge` takes `fullLabel`, the whole text behind a short `label`: it is the tooltip and what a screen reader reads instead of the label.
- `STATUS_TONE_BADGE` is exported next to `STATUS_TONE_DOT`: the badge classes of each status tone, for an element of your own.
- `KanbanBoard` takes `columnWidth`: `'fit'` makes the columns share the board's width, 200px each at least (the board scrolls when they do not fit), and the dragged card follows. Default `'fixed'`, 320px, as before.
