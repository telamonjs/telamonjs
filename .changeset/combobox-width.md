---
'@telamonjs/ui': patch
---

A long value in a `relationship` field (`Combobox`) no longer widens its column. In a layout of the app whose columns take their width from the content (`grid` without columns, `auto`, a `flex` row), the button grew to the whole text and left the card. Now it shrinks and cuts the text with an ellipsis. The grids of the library's own forms already held it.
