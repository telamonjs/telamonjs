---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

A month field. `MonthInput` takes a month and a year, typed (`MM/YYYY`) or chosen in a panel, by mouse or keyboard; the value is the string `YYYY-MM`, with `min`, `max` and `clearable`.

The field type `'month'` uses it instead of the browser's `<input type="month">`, which is a plain text box in some of them. The value is the same `YYYY-MM`. New in it:

- `minDate` and `maxDate`, read by the month (`'today'`, `{ field: 'start' }`). `AdminForm` refuses a month outside them and a text that is not a month, with or without a schema rule.
- A record that brings a `Date` or a `YYYY-MM-DD` gives its month.

`useFormat().month('2026-03')` writes it: `03/2026`, or `March 2026` with `'long'`.
