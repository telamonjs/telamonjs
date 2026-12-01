---
type: llm
focus: trace
weight: 1
---

Before using `DialogHeaderConfig`, `HeaderBadgeConfig`, `StatItem` or a `dialogs.view` prop it was not sure of, the run checked it in `node_modules/@telamonjs/ui/dist` type definitions, and the final code uses no prop absent from them (for example no `color` on the badge and no component as a stat value).
