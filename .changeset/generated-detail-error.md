---
'@telamonjs/cli': patch
---

`generate module`: the detail page passes the error of its query to `DetailHeader`, so a record that failed to load says so instead of "Loading...". The generated page needs `@telamonjs/ui` >= 1.82.0: update the ui before you generate again.
