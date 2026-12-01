---
'@telamonjs/auth': minor
---

Idle timeout on both halves of the session. `createAuthCallbacks({ idle: { ms, touchEveryMs? } })` stamps `activeAt` at sign-in, renews it at most once per `touchEveryMs` (default 60 s) and resolves `null` from `jwt` once the session was unused for more than `ms`, so next-auth clears the cookie. `createJwtAuthGuard({ idle })` answers 401 for such a token, tolerating `touchEveryMs` past `ms`. `sessionState(token, { idleMs })` returns the new `'idle'` state (precedence: revoked, idle, stale, fresh); a token without `activeAt` is never idle. New types: `SessionIdleOptions` and `AuthCallbacks`. The README also gains a troubleshooting note on updating the session from the server.
