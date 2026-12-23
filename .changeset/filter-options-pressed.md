---
'@telamonjs/ui': patch
---

The filter choices outside the button row now tell screen readers which one is on (`aria-pressed`), as the status buttons already did: the options of a filter dropdown (`TabToolbar.FilterSelect`, also what the status buttons become on a narrow row) and the `more` options in the Filters panel.
