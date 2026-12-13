---
'@telamonjs/ui': minor
---

New `ReadinessChecklist` in `@telamonjs/ui/business`: a verified go-live checklist grouped by area, with a percentage over the checks that count (not used, not applicable and optional checks are left out), "N of M", failing and blocking checks first, relative check times, estimated minutes and optional "not used" / "count again" actions.

`DetailAlert` gains `items` (a short list of `{ id, title, href? }`, links when `href` is set) and `max` (default 3, then "and N more"); with `items` the alert has `role="status"`, so it works as a blocking-items banner at the top of a page. New type `DetailAlertItem` in `@telamonjs/ui/detail`. Without `items` the alert renders as before.
