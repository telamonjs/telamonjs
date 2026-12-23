---
'@telamonjs/cli': minor
---

`generate module`: `list.extraFilters` declares filters that are not a field, such as `{ expiring: { label: 'Expiring', type: 'boolean' } }` or `{ answeredDays: { label: 'Answered', options: { '7': 'Last 7 days', '30': 'Last 30 days' } } }`. Each one is in the Filters panel, in the URL and a removable chip while active, and the list query of the API takes its parameter.

The rule is yours: write it in `listWhere` of the owned service. The generated service answers 400 for a value outside the options and 501 for a filter `listWhere` does not read, so a filter never looks applied while it does nothing. A name that is already a field, a column or a list parameter is refused when the definition loads. Output of existing definitions does not change.
