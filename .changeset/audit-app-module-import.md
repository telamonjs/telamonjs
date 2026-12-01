---
'@telamonjs/cli': patch
---

`add admin audit` in a monorepo no longer adds a second `APP_INTERCEPTOR` to an `AppModule` that already imports it.
