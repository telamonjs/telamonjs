---
'@telamonjs/ui': minor
---

`CalendarWithEvents`: drop something from outside on a day. Put the calendar and a list beside it inside `CalendarDragProvider`, wrap each entry of the list in `CalendarDragItem` (`id`, `label`, `disabled`), and `onItemDrop(itemId, date)` receives the day at local midnight. It works by mouse, touch and keyboard, and the buttons inside an item stay clickable. All from `@telamonjs/ui/business`.
