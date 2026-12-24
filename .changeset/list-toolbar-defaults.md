---
'@telamonjs/ui': minor
---

`ListDefaultsProvider` takes `toolbar`: how the toolbar of every `ListPage` looks (`actionsMenu`, `addPosition`, `showCounter`, `showRefresh`, `collapse`), under each list's own `list.toolbar`, which wins field by field. A nested provider now keeps the outer value of a prop it leaves out. New `toolbar.addPosition: 'end'` puts the create button after refresh and the "⋯" menu on desktop.
