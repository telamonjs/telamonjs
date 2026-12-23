---
'@telamonjs/data': minor
---

`createAuditRecorder`: `record(input, { tx })` hands the app's transaction to `write(record, { tx })`, so the record commits or rolls back with the work it audits. Name the client's type as the second type parameter (`createAuditRecorder<'customerId', Prisma.TransactionClient>`) or in `write`; a recorder that names none refuses `tx` at compile time.

The in-memory dedup window now opens when `write` resolves, not before: a read during a write that fails is no longer swallowed. Two equal reads at the same moment are both written. A rollback after `write` resolved is not seen by the recorder; `dedup.recent` covers that case.
