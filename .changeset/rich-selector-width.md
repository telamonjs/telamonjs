---
'@telamonjs/ui': patch
---

A long value in `RichSelector` and `RichSelectorField` no longer widens its column, the same fix as in `Combobox`: in a layout whose columns take their width from the content, the button now shrinks and cuts the text with an ellipsis.
