---
'@telamonjs/cli': minor
---

A new app starts on zod 4 (single app and monorepo). It no longer declares `@hookform/resolvers`, which it never imported: `@telamonjs/ui` brings its own. An app that exists changes nothing: zod 3 stays supported.
