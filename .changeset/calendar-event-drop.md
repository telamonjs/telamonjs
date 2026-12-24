---
'@telamonjs/ui': minor
---

`CalendarWithEvents`: `onEventDrop(event, date)` lets the user move an event to another day by mouse, touch (a long press, so the page still scrolls) or keyboard (Space, the arrows, Space). `date` is the new day with the event's own time of day. Return a promise and the event shows on the new day meanwhile, and goes back if the promise rejects. `draggable: false` on an event keeps it still. Without `onEventDrop` nothing changes.
