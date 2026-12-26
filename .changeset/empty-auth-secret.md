---
'@telamonjs/auth': patch
---

An empty `AUTH_SECRET` no longer hides `NEXTAUTH_SECRET` when a session token is encoded or decoded (`encodeSessionToken`, `decodeSessionToken`, `resolveTokenConfig`): the next one that has a value is used, as the guard already did.
