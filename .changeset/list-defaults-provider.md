---
'@telamonjs/ui': minor
---

`ListDefaultsProvider` sets how row actions show in every list of the app (`actionsDisplay={{ mode: 'auto', maxInline: 1 }}`: one action on the row, the rest in the "..." menu). A config's own `actionsConfig.display` still wins; without the provider nothing changes.
