---
'@telamonjs/data': minor
---

`sanitizePaginationParams` accepts raw query-string values (`page: '3'`, as Nest's `@Query()` delivers them) and treats `''`, `'0'`, `0` and `null` as "not given" (page 1, the default page size) — so `sanitizePaginationParams(query)` works on a DTO without converting first. A `pageSize` of `0` used to become `1`.
