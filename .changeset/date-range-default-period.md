---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`useUrlFilters`: a `dateRange` filter takes `defaultValue`, a period by name (`'last30Days'`, or any other id of `presets`). The list never queries without a period, on the first render included, and clearing the dates goes back to the default. As with the default of an `'options'` filter, it shows as a chip and the address has no param while it is on. The days are computed when they are used, in the user's time zone.
