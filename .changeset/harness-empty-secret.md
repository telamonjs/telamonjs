---
'@telamonjs/cli': patch
---

`generate module`: the generated specs run with the `.env` copied from `.env.example`, whose `NEXTAUTH_SECRET` is empty. Before, every case failed with "AUTH_SECRET or NEXTAUTH_SECRET must be defined". In an app you already have, `apps/api/test/int-harness.ts` is yours: change `process.env.NEXTAUTH_SECRET ??=` to `||=`.
