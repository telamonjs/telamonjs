---
'@telamonjs/ui': minor
---

`footerContent` of `ListPage` and `InfiniteList` also takes a function that gets the selected rows, `({ selectedRows }) => ...`, for example to show the sum of the selection. A long content wraps inside the status bar instead of squeezing the text beside it.
