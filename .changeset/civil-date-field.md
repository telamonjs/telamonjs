---
'@telamonjs/ui': minor
---

A `date` form field takes `civil: true`: its value is the day as `'YYYY-MM-DD'`, read from a `YYYY-MM-DD`, a midnight-UTC instant or a `Date` and handed to the schema and `onSubmit` as `'YYYY-MM-DD'`, typed or untouched, so no time zone moves a due date or a birth date. Fields without it keep today's value.
