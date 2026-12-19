---
'@telamonjs/ui': minor
---

A toolbar filter takes `counts: (params) => Promise<Record<string, number>>`: the list calls it with its search and filters minus that filter's own key and shows each button's count, the "All" button getting the sum. No more per-page counts query to keep in sync with the filters.
