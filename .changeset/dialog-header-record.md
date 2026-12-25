---
'@telamonjs/ui': patch
---

Closing the edit dialog of a list no longer replaces the page with the error screen when a `title` or `headerConfig` function reads a field that only the list row has: the dialog keeps the row until it is gone from the screen, and also when a refetch leaves the row out of the loaded page (the view dialog, its footer and its delete handler included). A header function that throws (a link to a record outside the page, where only the `getForEdit` values exist) costs only the rich header: the dialog shows a plain title and the form works. The content of both dialogs also stays while they close, instead of collapsing to the header.
