---
'@telamonjs/ui': minor
---

`DialogDefaultsProvider` takes `headerActionsMode='append'`: a dialog's own header `actions` keep the default ones (a help button) next to them instead of replacing them; `actions: null` still hides everything. `TabToolbar.Select` and `TabToolbar.StatsPills` take `helpTarget`. In `HelpDrawer`, a link to the article already in the URL, clicked in the extra tab, goes back to "On this screen".
