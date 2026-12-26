---
'@telamonjs/ui': minor
---

The command palette (`CommandPalette`, and the Ctrl+K of `AdminShell`) finds an item only when every word typed is a piece of its title, of its group or of one of its `keywords`, in any order, accents and case aside.

**The default changes:** it used to take loose letters in order, so "sair" also listed "Safras e itens a receber". An abbreviation such as "cnu" no longer finds "Create New User": put it in `keywords`. The order of what is found and the results of `search` (the server's) are as before.
