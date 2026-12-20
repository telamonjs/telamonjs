---
'@telamonjs/ui': minor
---

`QueueTabbedDashboard` toolbars follow the `TabToolbar` rules. The Real time and History rows are `collapse='auto'`: every control has one height, the search no longer squeezes to a sliver when the row is narrow (a side panel open), the History date range moves into "Filters" first, the status buttons (dots and counts, "All" last) become a dropdown labelled "Status", then the row wraps. The live indicator follows the locale. Status buttons now use `filter-button-<value>` test ids (were `status-filter-<value>` and `filter-<value>`).

`TabToolbar` controls are 40 px tall on phones (below `md`) and 32 px from `md`, the same as a `ListPage` toolbar; the search uses 16 px text on phones, and a `FilterButtons` button carries `aria-pressed`.
