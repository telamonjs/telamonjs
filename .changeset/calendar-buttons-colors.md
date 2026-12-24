---
'@telamonjs/ui': minor
---

`CalendarWithEvents`: works by keyboard, shows every event of a day, and takes any color.

- With `onEventClick` an event is a button named by its title, and with `onDateClick` the number of the day is a button named by the full date. Without the handlers nothing looks clickable any more. Today carries `aria-current="date"`.
- "+N more" is a button that opens every event of the day, with the same `onEventClick`.
- `color` takes `blue`, `green`, `gray`, `orange`, `red`, `yellow` and `purple`, or any other CSS color, with readable text in the light and the dark theme. A color that is not a 6-digit hex used to lose its background.
- Without `onEventClick`, a click on an event now counts as a click on its day.
