---
"@telamonjs/ui": minor
---

`ScrollArea` takes `orientation="vertical"` for vertical lists: the content box becomes a block with `min-width: 0`, so items can `truncate` instead of widening the list and scrolling sideways. The default (`"both"`) keeps Radix's table layout.
