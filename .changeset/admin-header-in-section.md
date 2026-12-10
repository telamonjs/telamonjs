---
'@telamonjs/ui': minor
---

`AdminHeader` goes compact inside an `AdminTabs` or `AdminPortal` section: the tab or rail label already names the page, so the icon, title, description, badges and fullscreen button are not drawn. Its `actions` (and `status`) move into the toolbar of the `ListPage` whose `header` holds it, beside the counter and refresh (infinite and paginated modes), or else render alone in a slim right-aligned row; with no actions it renders nothing, so a page's inner tabs sit right below the hub's tab strip. The new `inSection` prop (`'compact'` by default, or `'full'`) keeps the full header. Outside a section nothing changes.

`TabItem` takes an optional `description`, shown as the tab's tooltip; an `AdminPortal`/`ContentPortal` item's `description` is now also the rail tooltip.
