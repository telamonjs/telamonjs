---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

**Read before updating:** `DateRangePicker` (also the `daterange` field and the `dateRange` filter of `useUrlFilters`) now takes two clicks to choose a period, as it always should have. Before, the first click applied a one-day period and closed the calendar. A test that clicks one day must click the last one too (the same day again, for one day). `DateRangePickerDialog` and `TabToolbar.DateRange` no longer call `onChange` when they close with nothing changed, or with the last day still missing, and no longer cut a period over `maxDays`: it cannot be chosen.

One base to choose a period, in three places:

- **`DateRangeCalendar`** (new): the calendar to embed in any panel, with shortcuts, limits and hours.
- **`DateRangePicker`**: the same in a popover. New props: `minDate`, `maxDate`, `maxDays`, `confirm` ("Apply" and "Cancel"), `withTime`, `label`, `showPresetName`, `clearable`, `numberOfMonths`, `triggerClassName`. `presets` also takes names (`'today'`, `'last7Days'`, `'allTime'`) and functions of today. `value` also takes `YYYY-MM-DD` strings, and `onChange` receives the days as strings in a second argument, safe in any time zone.
- **`useUrlFilters`**, `dateRange` filter: with `'allTime'` in `presets`, all time can be chosen over a `defaultValue` and stays in the URL. `defaultOnlyUnfiltered` applies the default only to who arrives with no other filter, so a link to a record or a search is not hidden by it. `minDate`, `maxDate` and `maxDays` limit the calendar. `dateRangeProps(param)` gives the props to show the filter as a button in the toolbar. Without these options a filter behaves as in 1.81.

What looks different where they are already used:

- It opens on the month of the period (before, always the current one). One month below 768 px, with the shortcuts on top: on a phone it no longer runs off the screen.
- One day reads "03/02/2026" instead of "03/02/2026 - 03/02/2026", an open end reads "since …" or "until …", and in English the date is month first.
- The X is a button of its own, named "Clear", outside the calendar button. The X does not show while the filter is on its default period.
- The shortcuts follow the provider's time zone, and give whole days at local midnight ("Last 7 days" ended at the current hour, "This month" at 23:59:59.999).
- The month buttons are named "Previous month" and "Next month" in the language of the app (they were in English), and so are "today" and "selected" in the name of a day.
- `Slider` gives its `aria-label` to the handle, where screen readers look for it.
