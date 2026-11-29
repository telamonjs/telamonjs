---
'@telamonjs/cli': patch
---

The monorepo template's API `JwtAuthGuard` reads `?token=` only on SSE requests (`allowQueryToken: sseOnlyQueryToken`), so a session token in a URL is never accepted on a normal route.
