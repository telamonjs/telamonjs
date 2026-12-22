---
'@telamonjs/ui': patch
---

The `float` field reads what is typed as the locale writes it: in pt-BR, `1.500` and `1.500,00` are 1500 (they were 1.5 and rejected), in en `1,500` is 1500. A separator that cannot be a thousands one stays decimal (`12.5`, `0.500`). Stored values are read as before.
