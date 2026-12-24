---
'@telamonjs/ui': minor
---

`label` of a row action also takes a function of the row: `label: row => (row.paid ? 'Reopen' : 'Mark as paid')`. A label without an icon has no left margin.

The accessible name of a labelled row action changes: "Approve John", no longer "Approve item John", and just "Approve" on a row without a known name. Update the tests of your app that find the button by that name.
