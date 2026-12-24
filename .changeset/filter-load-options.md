---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

A toolbar filter with `displayMode: 'select'` can load its options: `loadOptions: () => Promise<ToolbarFilterOption[]>`, for a filter by client or by unit without a hook in the page. They load when the select first opens, are cached, and show loading and error (with a retry) inside the menu. A value that came from the URL stays applied and reads as the "no filter" wording until its label arrives. More than 10 options get a search field over the loaded ones.

`ToolbarFilterConfig.options` is optional now, for the fixed options that come first. Code that reads `filter.options` of a `ToolbarFilterConfig` has to allow for `undefined`; what `activeFilter()` and `defineStatus()` return still has it. `TabToolbar.FilterSelect` takes `searchable`, `loading`, `error`, `onRetry` and `onOpenChange` for options you load yourself.
