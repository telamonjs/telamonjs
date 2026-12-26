---
'@telamonjs/ui': minor
---

`DetailHeader` takes `error`, the one of the query: when the record failed to load, the title says so instead of "Loading...". Pass it beside `item`: `<DetailHeader item={data ?? null} error={error} … />`. The dialogs with a function `title` do this already.
