---
'@telamonjs/ui': patch
---

A form with a hidden field that the schema requires (`visibleWhen`, as the parent of a record created inside its detail page) sends the other fields converted by the schema. Until now they went out as typed: a price kept in cents went out in its main unit, and a date or a number as text. A hidden field inside a group (`person.code`) no longer stops the form without a message.
