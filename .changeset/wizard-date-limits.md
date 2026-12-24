---
'@telamonjs/ui': patch
---

The `wizard` field type checks `minDate`/`maxDate` of date fields on Next, as `AdminForm` does on submit: a typed day outside the limits blocks the step with the library's message. Before, only the calendar disabled those days.
