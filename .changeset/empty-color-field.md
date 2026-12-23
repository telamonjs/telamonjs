---
'@telamonjs/ui': patch
---

An empty `color` field no longer looks like black was chosen. The text input is empty, the swatch is crossed out and announced as "No color chosen" (new message `telamonjs.form.colorEmpty`), and picking black from that state now sets the value. Before, a required color was refused on save although a color was on screen.
