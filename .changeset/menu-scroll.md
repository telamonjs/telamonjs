---
'@telamonjs/ui': minor
---

A long menu opens on the active item, in both layouts of `AdminShell` (sidebar, area panel, compact column) and in their phone drawers. It scrolls again only when another page, area or level comes on screen, and never when the item is in sight, is the one the person just clicked, or while they scroll the menu. Only the menu scrolls, never the page.

In the sidebar, the active entry now has `data-active` (`item` or `section`): a test with a snapshot of the shell's HTML needs an update.
