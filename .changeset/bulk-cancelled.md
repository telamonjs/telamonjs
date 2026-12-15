---
'@telamonjs/ui': patch
---

Bulk actions: a `handler` may resolve `{ cancelled: true }` (the user dismissed a dialog the handler opened). It closes quietly: no toast, no list refresh, and the selection stays.
