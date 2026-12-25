---
'@telamonjs/ui': minor
---

**Change of behaviour: a `relationship` field (`Combobox`) no longer opens by receiving the focus.** Not by Tab, not as the first field of a dialog, and on a phone a tap no longer opens and closes it at once. A click, Enter, Space and the down arrow open it, and typing a character on the closed field opens it with the search started by that character. An end-to-end test that only focused the field to see the options must press a key or click. Enter picks the first result of a search, where it used to need the down arrow first, and keeps the current option when pressed right after opening. The button also keeps the name of the chosen option while a search leaves it out of the list.
