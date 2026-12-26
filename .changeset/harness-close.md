---
'@telamonjs/cli': patch
---

`generate module`: an error at the end of a generated spec is no longer hidden. When the test users of the suite cannot be deleted (a row your code wrote points at them), `close()` of `int-harness.ts` says so, after closing the app and the Prisma client, and the suite fails naming it beside the rows that stayed. Before, the users were left in the database in silence.

`apps/api/test/int-harness.ts` is yours after the first run, so an app you already have keeps its `close()`: to get this, replace its body with the one of a new app. The specs change on the next `generate module`.
