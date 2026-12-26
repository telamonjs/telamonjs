---
'@telamonjs/ui': patch
---

Names that only a screen reader reads were always in English. They now follow the language of the app: the search, clear, columns, refresh and add buttons and the pages of `DataTable`, the input of `FileUpload`, the `Breadcrumb` primitive and the buttons of `Carousel`.

**The default changes**: a test that finds one of them by its English name in an app in another language needs the new name. In English a few change too: "Page 2" is "Page 2 of 5", "Refresh data" is "Refresh", "Add new item" is "Add", "Search table" is the placeholder of the search. "Show filters" is the visible text "Filters", with `aria-expanded`.
