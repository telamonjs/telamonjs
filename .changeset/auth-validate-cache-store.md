---
'@telamonjs/auth': minor
---

`createJwtAuthGuard`: the `validateUser` verdict cache is pluggable and invalidatable.

- New `validateUserCache` option: a `ValidateUserCacheStore` (`get(key)`, `set(key, value, ttlMs, userIds)`, optional `deleteUser(userId)`), shaped after a Redis client, so replicas share verdicts. Needs `validateUserCacheTtlMs`. A store error is logged and treated as a miss.
- New static `invalidateUser(userId)` on the guard class: drops every cached verdict of that user (and of the impersonations they started). With a shared store it reaches every replica.
- Cache keys are now a SHA-256 of the session token, indexed by user id. Without the new option the behavior is unchanged: in memory, per guard class, 1000 entries, thrown errors never cached.

`createJwtAuthGuard` takes `messages` to replace the English text of its 401s: `invalidToken`, `sessionInvalid` and `impersonationInactive` (new `JwtAuthGuardMessage` type). A key left out keeps its default, and `createException` receives the replaced text.

`createApiKeyGuard` takes `messages: { invalidKey }` to replace its English 401 'Invalid or missing API key' (new `ApiKeyGuardMessage` type), as `createJwtAuthGuard` does. An unset expected key in `staticApiKey` stays a 401 (fail closed), now documented.
