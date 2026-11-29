---
'@telamonjs/auth': minor
---

`createApiKeyGuard` takes `messages: { invalidKey }` to replace its English 401 'Invalid or missing API key' (new `ApiKeyGuardMessage` type), as `createJwtAuthGuard` does. An unset expected key in `staticApiKey` stays a 401 (fail closed), now documented.
