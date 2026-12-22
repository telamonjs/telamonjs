---
'@telamonjs/ui': patch
---

The `ListPage` toolbar (and any `TabToolbar collapse='auto'`) collapses when content reaches the row after the first render without the toolbar rendering again, such as a section header's action that waits for the session. Before, the row overflowed and cut its last control. The `AdminShell` top bar measures its `HeaderAction`s the same way.
