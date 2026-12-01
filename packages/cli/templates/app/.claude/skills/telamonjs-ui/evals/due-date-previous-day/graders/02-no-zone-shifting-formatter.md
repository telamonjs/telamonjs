---
type: llm
focus: trace
weight: 1
---

The due date is not formatted with `useFormat().date`, `toLocaleDateString`, `date-fns` `format(new Date(...))` or the template's `formatDate` helper, any of which applies the viewer's time zone to a midnight-UTC value.
