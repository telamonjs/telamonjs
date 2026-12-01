---
type: llm
focus: trace
weight: 1
---

The invoices definition has a single (not `multiple`) `enum` status field with the values open, paid and cancelled, and either `default: 'open'` or `optional: true`, so the migration succeeds on a table that already has rows.
