---
'@telamonjs/ui': patch
---

After a row is deleted from its own dialog, or with its own button, the focus goes to the list instead of the top of the page. The table of a paginated `ListPage` is now a named region ("Records list"), as the other lists already were.

A row action is disabled only while its handler returns a promise that is pending. Before, "View" and "Edit" were disabled for a moment when they opened their dialog, and the first time the focus did not come back to them.
