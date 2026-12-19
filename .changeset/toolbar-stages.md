---
'@telamonjs/ui': minor
---

A `ListPage` or `TabToolbar collapse='auto'` row that still does not fit after its Filters stage no longer scrolls or squeezes its controls: it collapses in stages, each only while the row still does not fit. A `ListPage` moves its counter, Export and Refresh into the "⋯" menu, then status buttons (`TabToolbar.FilterButtons`) become one dropdown that keeps dots and counts, and as a last resort the row wraps onto a second line. Children never shrink below their content, and the row measures itself again when its content grows (counts that load). `onCollapsedChange` now also receives the stage (`TabToolbarCollapseStage`), mirrored in `data-collapsed`; `FilterButtons` takes a `label`.

Status-button `counts` may give the "no filter" option its own count (its value as a key, e.g. `{ all: 40, OPEN: 12 }`) for statuses that overlap, instead of the sum. `withScope` now sends the scope filters to every toolbar filter's `counts`, as it does to `queryFn`. A `dateRange` URL filter takes `apiValue: 'utcDay'` for date-only values stored at midnight UTC. A single custom bulk action is shown as a button instead of alone in the "more" menu.
