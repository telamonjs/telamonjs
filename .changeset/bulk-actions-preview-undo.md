---
'@telamonjs/ui': minor
---

Bulk actions gain three optional fields. `permission` hides an action the list's checker denies (the same rule as row actions). `preview` resolves a summary and the rows to skip, each with a reason, and opens a Confirm / Cancel dialog before the batch runs; skipped rows never reach `handler`, and `rowLabel` names them. `undo` adds an "Undo" button to the success toast, called with the `batchId` the handler returns and the rows that ran; the list refetches after the run and after the undo. `handler` may now resolve `{ message?, batchId? }` too. New type: `BulkActionPreview`. Existing bulk actions behave as before.
