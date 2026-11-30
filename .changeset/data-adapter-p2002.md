---
'@telamonjs/data': patch
---

`PrismaExceptionFilter` names the `field` of a `P2002`/`P2003` raised through a driver adapter such as `@prisma/adapter-pg`, which reports the constraint in `meta.driverAdapterError` instead of `meta.target`. A default unique index name (`tags_organizationId_name_key`) is split into its columns.
