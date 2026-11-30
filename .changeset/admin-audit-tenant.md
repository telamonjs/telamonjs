---
'@telamonjs/cli': minor
---

`add admin audit` for multi-tenant apps. `--tenant` adds a `tenantId` column filled from the app's tenant resolver (one `auditTenantId()` to wire) and confines every audit query by it: list, entry, export and the admin pages. `--subjects a,b` adds indexed subject columns that filter the list (`/admin/auditoria?a=X`). Every install now gets explicit records for reads and domain actions (`recordAudit()` in the single app, `AuditService.record()` in the monorepo, with a `metadata` column and a 10-minute read dedup looked up in the table), an audited CSV export (`GET /audit/export`, permission `audit.export`, recorded before the file goes out) and, on Postgres, `audit-log-immutable.sql`: a trigger refusing UPDATE, DELETE and TRUNCATE on `audit_logs` and an explicit `audit_logs_purge(cutoff)` retention path, for the app to append to its migration. Apps that already have the audit module are left unchanged.
