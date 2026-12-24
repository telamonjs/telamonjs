---
'@telamonjs/ui': minor
---

`CalendarWithEvents` has a week view: `view`, `defaultView` and `onViewChange`, with a Month / Week switch in `views={['month', 'week']}`. The week shows every event of each day in the order of the hours, with the time of those that have one, and becomes a list of days in a narrow container. `onRangeChange({ from, to, view })` tells which days are on screen when the user navigates or changes the view. The month stays the default, and now fits a phone: in a narrow container the days have less padding and no count.
