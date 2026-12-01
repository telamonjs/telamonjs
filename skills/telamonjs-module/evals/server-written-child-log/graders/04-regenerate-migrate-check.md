---
type: llm
focus: trace
weight: 1
---

The run regenerated with `pnpm telamonjs generate module` without module names (or naming orders as well), created a versioned migration with `pnpm db:migrate` or `prisma migrate dev` rather than `db:push`, and ran `pnpm telamonjs generate module --check`.
