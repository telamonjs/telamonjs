---
'@telamonjs/ui': patch
---

The cards that replace the table on phones (`MobileCard`) render a column's own `cell`, such as a status badge. Before, a column with an accessor always showed its raw value.

- Inside `DataTable` and `ListPage` the cell gets the table's real context; used on its own, `MobileCard` gives it `row.original`, `getValue()` and `row.getValue(id)`. New optional `row` prop to pass the real row yourself.
- A `cell` may return a block element.
- A column with a `cell` and no `header`, such as one that holds a button, shows at the foot of the card without a label, instead of being dropped or labelled "Field 3". In the first two places it is still the title or subtitle. Pressing the button does not also open the card.
- A nested `accessorKey` (`customer.name`) shows its value on the card.
