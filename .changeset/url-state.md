---
'@telamonjs/ui': minor
---

`useUrlState(param, { parse, serialize?, default, history? })` keeps one value of a work screen's toolbar in the URL (invalid values fall back to the default, the default stays out of the URL), and `TabToolbar.Search` takes `urlParam` (with `debounceMs`) to keep a search there. Two `useUrlSync` writes in the same tick no longer overwrite each other.
