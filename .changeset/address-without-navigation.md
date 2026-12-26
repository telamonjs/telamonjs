---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

**Read before updating:** if a page of yours has a `ListPage` with `urlSync` and its server puts something back in the address when a filter goes away (a redirect that adds a default period, for example), that no longer happens for the filters of `ListPage` itself (`urlFilters` and the toolbar filters listed there): the server is not asked on each change. There is no error to see, only a list that queries without the filter, which can be a heavy query. Move that default to the client (the `queryFn`, or the `defaultValue` of the filter), or to `useUrlFilters`, which still asks the server.

Dialogs, filters, search, sort and page write the address without a navigation. With `dialogs.*.urlParam` and `urlSync`, the address changes at once and nothing is asked of the server; before, each change was a round trip of the Next router, and a link clicked while it was on its way was lost. The tab of `QueueTabbedDashboard` and closing the `HelpDrawer` do the same.

- **What changes for a page of yours:** a Server Component that reads `view`, `edit`, `create`, a key of `urlFilters`, `search`, `sortBy`, `sortOrder`, `page` or `pageSize` from `searchParams` still gets them when the page loads, but is no longer rendered again on each change. Read them in a Client Component (`useSearchParams`, or the `queryFn` of the list), or call `router.refresh()` in an effect that depends on the param.
- `useUrlSync`: `setParam`, `setParams`, `clearParam` and `clearAllParams` accept `{ shallow: true }` for the same. Without it they use the router, as before.
- `useUrlFilters` accepts `shallow: true`. The default is still the router, for pages that read the filters on the server; set it when yours does not.
- `useTabUrlSync` and `useUrlState` still use the router.
- A link or a `router.push` to another page is no longer cancelled by a search that was still being typed, or by a dialog that closes with the same click.
- Closing a dialog clears its param at once instead of 300 ms later: a test that waited for it can stop waiting.
