---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`toolbar.search.width` sets how wide the search of a `ListPage` toolbar is on a desktop: `'md'` (as today), `'lg'`, or `'fill'` for all the free space of the row. In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ search: { width: 'lg' } }}>`). The search gives the extra width back before any button of the row moves into a menu.
