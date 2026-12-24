---
'@telamonjs/ui': patch
---

`AdminShell` rail: a change of the query alone (a list with `urlSync` writing its sort) no longer drops the area picked in the panel nor closes the overlay and the drawer. They reset when the pathname or the active menu item or area changes, so `/hub?tab=a` to `/hub?tab=b` still does when both are in the menu.
