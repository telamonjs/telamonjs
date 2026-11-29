---
'@telamonjs/cli': minor
---

`telamonjs migrate` and the `prefer-subpath-import` lint rule no longer point a `'use client'` file at the `@telamonjs/ui/server` entry: there `createPaginatedResponse` goes to `@telamonjs/data` (the same function, client-safe), and the report notes when the app's `package.json` lacks that dependency.
