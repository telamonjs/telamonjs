---
'@telamonjs/ui': minor
---

`KanbanBoard` covers pipeline boards. Cards can be any object with an `id`, drawn by `renderCard`; the column header can show a sum of a numeric field (`columnSummary`, money in integer cents or a number), with server figures for paginated columns (`column.total`), or be replaced with `renderColumnHeader`. An `onCardMove` that returns a promise moves the card optimistically, marks it pending and puts it back if the promise rejects; `confirmOnDrop` can cancel a move before it runs. Columns can refuse drags (`draggable: false`) or drops (`droppable: false`) and page their cards with a "Load more" button (`hasMore` + `onLoadMore`). Cards also move with the keyboard, with screen-reader announcements in the active locale, and each column scrolls on its own. Existing boards keep working unchanged.
