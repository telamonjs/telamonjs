---
'@telamonjs/cli': patch
---

`generate module` writes the texts of a definition (labels, descriptions, placeholders, options) as messages that render as written: braces and `<` are escaped, where `Accepts {{...}}` used to produce an invalid message and the screen showed its key. Regenerate to fix an existing one. A text already escaped by hand (`'{'`) now shows its quotes: write it plain.
