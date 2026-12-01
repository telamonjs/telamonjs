---
type: llm
focus: trace
weight: 1
---

The selected status is kept in the URL: the ListPage receives `urlSync` and `urlFilters` containing the filter key (or the filter is built with `useUrlFilters`), and no React `useState` holds the selected status.
