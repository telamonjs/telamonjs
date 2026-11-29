---
'@telamonjs/data': minor
---

`PrismaExceptionFilter({ rules })` overrides the status as well as the text per Prisma code,
`validation` or `default` (`{ P2025: { status: 410 } }`), and maps codes the filter leaves out
instead of answering them with the logged 500. `messages` keeps working as the text-only shorthand;
`rules[key].message` wins over it. The body's `error` now follows any status (`410` → `'Gone'`).
New type `PrismaErrorRule`.
