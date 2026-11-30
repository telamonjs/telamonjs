---
'@telamonjs/auth': minor
---

`createAuthCallbacks({ claims })` copies the app's own claims user → token → session and swaps them on impersonation like the built-in ones: the target's value (from the new `target.claims` of `createImpersonationToken`) while it lasts, the actor's back on stop or expiry. A target without the claim gets none. No option, same behavior.
