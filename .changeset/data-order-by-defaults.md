---
'@telamonjs/data': minor
---

`buildPrismaOrderBy` and `buildPrismaOrderByMulti` no longer throw a TypeError on a missing sort (an optional DTO `sortBy` without a default). A missing or empty `sortBy` gives `undefined` (no ordering), and a missing Multi list gives `[]`. A new last argument, `PrismaOrderByDefaults` (`{ defaultSortBy?, defaultOrder? }`), sets the fallback field and direction; the default direction stays `'desc'`. A string `sortBy` keeps the `PrismaOrderBy` return type.
