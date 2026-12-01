---
'@telamonjs/permissions': patch
---

`prismaScopeWhere` answers `none` with an empty `in` on a mapped column, which stays false when nested in an `AND`. The previous empty `OR` was dropped by Prisma inside an `AND`.
