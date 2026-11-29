---
'@telamonjs/cli': minor
---

`telamonjs migrate` and the `prefer-subpath-import` lint rule no longer point a `'use client'` file at the `@telamonjs/ui/server` entry: there `createPaginatedResponse` goes to `@telamonjs/data` (the same function, client-safe), and the report notes when the app's `package.json` lacks that dependency.

`telamonjs link` warns, per package, when the local checkout is older than the range the app pins (`local checkout ui@1.15.3 is behind the pinned ^1.18.0 — pull it`; for an entry already linked, the range committed at `HEAD`). New `--quiet` flag: only warnings and errors are printed, so a post-commit hook can relink silently; the monorepo template's `post-commit` uses it, and the docs show the same hook for a single app.
