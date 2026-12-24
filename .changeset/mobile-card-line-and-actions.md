---
'@telamonjs/ui': minor
---

Mobile cards of an infinite list (`list.mobile: 'cards'`):

- Every column with `meta.mobile: 'subtitle'` shows, in one line separated by a dot, the empty ones left out. Before, only the first did: a second `'subtitle'` column that was hidden now appears.
- `actionsConfig.display.maxInlineMobile: 1` keeps the first row action visible on the card, and in a table row on a phone with `mode: 'auto'`; the others go to the "⋯" menu, and so do view and delete when there are others: a tap on the row already opens the record, and delete is too easy to hit. On the card, a visible action and the menu sit on a last line of their own, so they take no room from the title. Also in `ListDefaultsProvider`.
- The arrow of a row that opens in place has a 44 px touch area on a card, which does not grow.
