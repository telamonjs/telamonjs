---
'@telamonjs/cli': minor
---

`generate module`: `list.toolbarFilters: ['unit', 'urgent']` puts filters of `list.filters` in sight, a toolbar select each after the status buttons, and leaves the others in the Filters panel. The URL parameter does not change, the select has no chip, "Clear filters" empties it and the status counts follow it. It takes `ref`, `enum` and `boolean` fields and needs `@telamonjs/ui` 1.77.0 or later. Without it the page is generated as before.

A `boolean` field is now accepted in `list.filters` without being the status: a Yes/No filter, `?<field>=true|false` in the API.
