---
'@telamonjs/ui': minor
---

Lists on phones.

- An infinite list whose container has no height limit no longer fetches page after page on its own until the last one: it loads the next page only when its end is near the screen. In development, a list without a height limit logs one warning.
- `mobileFill` on `AdminPortal`/`ContentPortal`: the open section now scrolls by itself below `md`, so a section with a report, a dashboard or a form scrolls while a `ListPage` stays bounded and scrolls in its own container. Remove any per-panel scroll wrapper you added for this. `ListPage` also fills a flex-column parent in WebKit.
- New `list.mobile: 'cards'`: below 768px an infinite list renders each row as a card. Use `cardComponent` (now also honoured by infinite lists) or let the card be built from the columns' new `meta.mobile` (`'title' | 'subtitle' | 'detail' | false`). A tap does what a row click does, row actions go to the card's "..." menu and bulk selection keeps a checkbox per card. Opt-in; desktop unchanged.
- Form grids of 3 or more columns show two columns between 640 and 767px instead of N cramped ones; from 768px up they are unchanged.
