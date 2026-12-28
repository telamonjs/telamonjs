---
'@telamonjs/ui': patch
---

- The bar of the bulk actions goes to another line when its buttons do not fit: on a phone "Export", "Delete" and "Clear selection" ran out of the screen, and in a list with pages the bar pushed the add button out. Where they fit nothing changes.
- A stat as a badge (`position: 'chips'` of a dialog header, `DetailHeader`) is one line, never wider than its container: a long value is cut, with the whole text in its `title`. On a phone the icon of a dialog header with badges or chips is on the line of the title.
- The strip of tabs of a form moves to the tab that opens out of sight, with an error of the submit for example. The active tab is also no longer under the chevron, in `ContentTabs` too.
