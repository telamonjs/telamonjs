---
'@telamonjs/cli': patch
---

Fix: the monorepo template's husky hooks failed every commit of an app with nothing linked, because husky runs them with `sh -e` and a `grep` that finds nothing exits 1. Apps created with an earlier version can apply the same change: `|| true` at the end of the `linked=$(...)` line of `.husky/pre-commit` and of the `installed=$(...)` line of `.husky/post-commit`.
