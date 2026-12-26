---
'@telamonjs/ui': minor
---

**The default changes**, on a phone only (below 768px): controls have 44 px to touch, and fields have text that iOS does not zoom into.

- The footer buttons of forms, wizards, confirmations, the view and portal dialogs and the Filters sheet are 44 px high (40 before).
- The X of a dialog, a sheet and a filter chip, a switch, the "⋯" of a card, "Clear filters" and the buttons in a dialog header's `actions` keep their drawing and get a 44 px touch area. Areas do not overlap: the header's actions and the lines of filter chips are further apart for that.
- The page buttons of a paginated table are 44 px high and 36 px wide to touch.
- The search of the selectors, `Command`, `HelpDrawer`, sub-lists, the dashboard header and the queue screens, and the text of `RichTextEditor`, have 16 px on a phone. On a desktop, the search of `PopoverSelector` and `HelpDrawer` keeps the 14 px it was already drawn with.

`Button` keeps its sizes.
