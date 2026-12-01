---
type: llm
focus: trace
weight: 1
---

The run regenerates with `pnpm telamonjs generate module` (no names, or after checking that no other module changes) and runs `pnpm telamonjs generate module --check`, and does not create a migration or run `db:push` for a change that touches no model column.
