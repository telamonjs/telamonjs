---
'@telamonjs/ui': minor
---

`useUrlFilters` date ranges take `apiValue: 'instant'`, which hands the API the start of the first day and the end of the last day in the user's time zone as ISO instants, and `presets` (`'today'`, `'yesterday'`, `'last7Days'`, `'last30Days'`, `'thisMonth'`, `'lastMonth'`, `'last3Months'`), shortcuts computed in that time zone. The URL keeps `YYYY-MM-DD` and ranges without them work as before.
