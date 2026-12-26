---
'@telamonjs/cli': minor
---

A new app starts on zod 4 (single app and monorepo). It no longer declares `@hookform/resolvers`, which it never imported: `@telamonjs/ui` brings its own. An app that exists changes nothing: zod 3 stays supported, and the docs have a page about the move ([Moving an app to zod 4](https://telamonjs.com/docs/reference/zod-4)).

The `telamonjs-crud` skill says to leave the `.default()`s of the create out of the schema of a `PATCH`.
