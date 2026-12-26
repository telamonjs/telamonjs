---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

Columns and phone cards:

- `meta.align: 'left' | 'center' | 'right'` on a column aligns its header and its cells in `ListPage`, `DataTable`, `InfiniteList`, `VirtualDataTable` and `SubList` (`listFields`). `'right'` also gives the figures one width, and puts the sort arrow before the text.
- `actionsConfig.display.mobileFullWidth` makes the action that `maxInlineMobile` keeps on the card as wide as the card. It can be set for the whole app in `ListDefaultsProvider`.

**The default changes**: a value too long for a phone card (infinite list, `DataTable`, `SubList`) goes to more lines instead of being cut with an ellipsis. Cards with long texts are taller; to keep a text on one line, return `<div className='truncate'>` from the column's `cell`.
