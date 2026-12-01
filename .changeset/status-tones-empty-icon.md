---
'@telamonjs/ui': minor
---

One status color everywhere: `StatusBadge` takes a `tone` (`StatusTone`: `neutral`, `info`, `success`,
`warning`, `danger`), `STATUS_TONE_DOT` gives a filter button's dot class in the same hue, and the dialog
header badge takes `tones` (or `getTone`) to render that `StatusBadge` instead of a variant badge, so a
success value is green in the list and in the header (a value without a tone is neutral; `variants` works as
before). Lists get `list.emptyIcon` (a Lucide icon name) for the empty state, in `ListPage`, `DataTable` and
`InfiniteList`.
