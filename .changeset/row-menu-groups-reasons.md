---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The row "⋯" menu can be read better:

- `separatorBefore: true` on an action starts a group. The separator is never first, last or doubled when a row hides the actions around it.
- `tooltip: { content, showWhenDisabled: true }` on a disabled action now shows its text under the label in the menu, and screen readers announce it: the arrow keys reach the item, which does nothing and leaves the menu open. A standard action without a `label` keeps its name ("Edit") above the reason. Before, the menu did not show it at all.
- `tooltip` as a function of the row may return a message (`msg()`) or a `{ content, showWhenDisabled }`, not only a string: the reason can be the row's own.

**The default changes**: the text of a row action no longer grows when the pointer is over it.
