---
'@telamonjs/ui': patch
---

Four small fixes in lists:

- The box of the column chooser is as wide as its texts ask (200 to 320 px), so its title no longer wraps in tight lines.
- The native checkboxes of the column choosers and of "save view" are dark in the dark theme.
- **The default changes**: the default phone card of `DataTable` leaves out a column hidden in "Columns", and the next one takes its place. It drew the first four whatever was hidden. Your own `cardComponent` is not touched.
- An inline Edit, View or Delete button that is off, has no label and has a tooltip with `showWhenDisabled` keeps its own accessible name ("Delete Acme"), with the reason as its description. It was named by the reason, as if "Already invoiced" were an action.
