---
'@telamonjs/data': minor
---

New `paginationArgs({ page, pageSize })` in the root entry: Prisma's `{ skip, take }` from the output of `sanitizePaginationParams`. Pure arithmetic, no second clamp, so a custom `maxPageSize` survives; it returns only `skip` and `take`, so it spreads into `findMany`.
