---
'@telamonjs/permissions': minor
---

`createPermissionChecker` and `createPermissionsGuard` take `roleCode`, which reads the code of a role of the app's own shape (e.g. `(role) => (role as Papel).codigo` for roles shaped `{ id, codigo, nome }`), so `bypassRoles` and `rolePermissions` match them. `isAdminRole`, `isSuperAdminRole` and `hasGlobalDataVisibility` take it as a third argument, and `PermissionSubject` accepts such role objects. Without it, roles are read as before: a string or a `{ code }` object. New type export: `RoleCodeFn`.
