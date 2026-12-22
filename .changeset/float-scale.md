---
'@telamonjs/ui': minor
---

`FormField.scale`: the decimal places of a `float` field, which decide what a lone thousands separator means. In pt-BR, a typed `1.500` is 1500 with `scale: 2` and 1.5 with `scale: 3` or more. Without `scale` it is 1.5 again, as before 1.70.0: that version read it as 1500 in every field, so a value with three decimals typed with a dot (`1.025`) was stored a thousand times larger. `1.500,00` is still 1500 everywhere. Declare `scale: 2` in the money and percentage fields you write by hand.
