---
"@telamonjs/cli": patch
---

Monorepo template: `apps/api/nest-cli.json` sets `"deleteOutDir": true`, so `pnpm build` and `pnpm dev:api` never share an incremental `dist` (mixing them could load two copies of a shared module with state). Existing apps can flip the same flag.
