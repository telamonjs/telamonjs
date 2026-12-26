---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`list.statusBar` chooses what the bar under an infinite (or reorderable) list shows: `count: false` hides "100 of 129 items", `allLoaded: false` hides "All items loaded", and `separator: true` puts a line between the count and `footerContent` that goes away when `footerContent` wraps to a line of its own. For every list: `<ListDefaultsProvider statusBar={{ allLoaded: false, separator: true }}>`, field by field under the list's own. `InfiniteList` takes the same `statusBar`.
