---
'@telamonjs/ui': patch
---

`minDate` and `maxDate` of a field with a dotted name (`period.end`) are checked on submit, and a `{ field: 'period.start' }` limit follows a nested field, in `date` and `month` fields. **A form can now refuse a date it used to let through** on submit, typed or already in the record: these limits were ignored there.
