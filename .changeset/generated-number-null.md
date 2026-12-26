---
'@telamonjs/cli': patch
---

A cleared number in a module of `telamonjs generate crud` is no longer saved as 0, nor a cleared date as 1970. The generated schemas used `z.coerce.number()` and `z.coerce.date()`, which read `null` (what the field emits when it is cleared) as zero, in the form and in the route handlers (create and PATCH). Now a required column refuses it and the form asks for the value, an optional one saves `null` (an empty text too), and a number, a `Date` or their text are accepted as before. The same fix is in the `NUMBER` value of `telamonjs add admin parameters`.

A module already generated keeps its schemas. In its `config.tsx` and in its two route handlers (`route.ts` and `[id]/route.ts`), change:

- `z.coerce.number()` to `z.preprocess((v) => (typeof v === 'string' ? (v.trim() ? Number(v) : null) : v), z.number())`
- `z.coerce.date()` to `z.preprocess((v) => (typeof v === 'string' ? (v.trim() ? new Date(v) : null) : v), z.date())`

A `.nullish()` or `.optional()` after it goes inside, after `z.number()` or `z.date()`. Leave the `z.coerce.number()` of `page` and `pageSize`. Rows saved before with 0 or 1970-01-01 by a cleared field are not corrected. The number and date columns of `generate module` were already right.
