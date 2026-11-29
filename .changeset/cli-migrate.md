---
'@telamonjs/cli': minor
---

`telamonjs migrate [--dry-run] [--cwd <dir>] [--transform <name...>]`: a codemod for an app's `@telamonjs/ui` imports. `subpath-imports` (default) moves the deprecated root names to their subpath, keeping aliases and `type` modifiers; `query-params` (default) retypes `queryFn` params from `PaginationParams` to `ListQueryParams` when that is unambiguous; `unwrap-asqueryfn` (opt-in) replaces `asQueryFn(fn)` with `fn`. Idempotent; files it cannot rewrite safely are listed for manual review. New `telamonjs lint` rule `prefer-subpath-import` (warning) flags the same deprecated root imports, and `generate crud` now imports `SemanticCard`/`SemanticField` from `@telamonjs/ui/detail`.
