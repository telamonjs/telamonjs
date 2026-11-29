---
'@telamonjs/ui': minor
---

Root re-exports that have a subpath home are deprecated (JSDoc `@deprecated`, so editors strike them through). Every name stays exported from `@telamonjs/ui`; nothing breaks. The home of each one: `@telamonjs/ui/charts` (the charts, eager and `*Lazy`, `KPICard`, `ProgressTracker`, `ComparisonTable`), `/detail` (`Detail*`, `SemanticCard`, `SemanticField`, `StatusConfig`, `CardColor`), `/business` (`Timeline`, `KanbanBoard`, `CalendarWithEvents`), `/cards` (`StatCard`, `QuickAction*`), `/pickers`, `/filters`, `/i18n` (`msg`, `useText`, `TelamonjsI18nProvider`, ...), and `/server` for the server helpers `buildPrismaOrderBy`, `buildPrismaOrderByMulti` and `createPaginatedResponse`. The full list is in `docs/exports.md` and on the Deprecations page; `telamonjs migrate` rewrites the imports.
