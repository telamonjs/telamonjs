---
'@telamonjs/cli': minor
---

`generate module`: the two buttons of a boolean `list.status` follow the order of `labels` in the definition, `{ false: 'To pay', true: 'Paid' }` draws "To pay" first. A definition that already wrote `false` first gets its buttons swapped the next time it is generated; `default` does not change, and neither does anything for `true` first.
