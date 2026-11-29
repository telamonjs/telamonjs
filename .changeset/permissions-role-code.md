---
'@telamonjs/permissions': minor
---

`createPermissionChecker` and `createPermissionsGuard` take `roleCode`, which reads the code of a role of the app's own shape (e.g. `(role) => (role as Papel).codigo` for roles shaped `{ id, codigo, nome }`), so `bypassRoles` and `rolePermissions` match them. `isAdminRole`, `isSuperAdminRole` and `hasGlobalDataVisibility` take it as a third argument, and `PermissionSubject` accepts such role objects. Without it, roles are read as before: a string or a `{ code }` object. New type export: `RoleCodeFn`.

`createPermissionsGuard` also takes `messages: { unauthenticated?, forbidden? }` (`forbidden` may be a function of the route's required clauses) for the default exception texts, and `unauthenticatedStatus: 401 | 403` (default 401) for apps that answer a request without a user with a 403. `createException` gets a third argument, `{ required, user, request }`, so the response can name the missing permission.
