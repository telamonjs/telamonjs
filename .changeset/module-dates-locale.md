---
'@telamonjs/cli': minor
---

Dates in the screens `generate module` writes follow the app's language: the list column, the view dialog and its header, and the detail page. They were always dd/mm/yyyy, so an app in English showed March 8 as 08/03/2026. In pt-BR nothing changes, and the day never shifts with the time zone.

Two values of the dialog header change too, to match what the list column shows: a money stat now has the app's locale and currency (it used the browser's locale, and no currency symbol unless the field had one), and a record named by a date shows that date formatted, not `2026-03-08`.

Regenerate the modules to get it. The generated files need `@telamonjs/ui` 1.62.0 or later in the app.
