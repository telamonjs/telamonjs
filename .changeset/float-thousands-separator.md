---
'@telamonjs/ui': minor
---

A `float` field that is not focused shows the thousands separator of the locale: `1.500,5` in pt-BR, `1,500.5` in en. While focused, it shows the plain number and what the user types, as before. No decimals are dropped and the value never changes.

A whole number from 1,000 to 999,999 is grouped only when the field sets `scale` to 0, 1 or 2. Without it, or with 3 or more, `1.500` means 1.5, so the field keeps showing `1500`. Tests that read a `float` field's text may need the separator.
