---
'@telamonjs/cli': minor
---

`generate module`: read-only modules, status buttons and a list header.

- `readOnly: true` for rows only the server writes: the API has `GET` list and `GET /:id` only (POST, PATCH and DELETE answer 404), with no DTOs, no `write` permission code and no create, edit or delete in the web (no "New" button, form, dialogs or row mutations). It works as a list, a detail tab and a child of a `parent`; the generated spec seeds rows through Prisma. Combining it with `insertOnly` is refused.
- `list.status` draws an enum filter as buttons with a row count each: groups of values, a default group, "All" last, rare values in the Filters panel. The other filters go in the Filters panel as removable chips. The API gets `GET /<name>/<field>-counts` and expands a group id in `?<field>=`.
- Every generated list page keeps its filters in the URL (`urlSync` + `urlFilters`).
- The list page has a header with the title, the new `description`, the menu icon and the "New" button.
