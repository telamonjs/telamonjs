---
type: llm
focus: trace
weight: 1
---

The row click comes from `dialogs.view` (with `urlParam: 'view'`, a `renderContent` and `mutations.getForView` or `getForEdit` to fetch the record), not from a hand-written row `onClick`, a router push or a new `[id]` page; the view dialog's footer provides edit, with no extra edit button written by hand.
