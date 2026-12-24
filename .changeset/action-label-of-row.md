---
'@telamonjs/ui': minor
---

`label` of a row action also takes a function of the row: `label: row => (row.paid ? 'Reopen' : 'Mark as paid')`. A label without an icon has no left margin, and the accessible name of an action on a row without a known name is just the label ("Approve", not "Approve item").
