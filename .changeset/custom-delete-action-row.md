---
'@telamonjs/ui': patch
---

A custom row action with the id `delete` now gets the row in its `handler`, like every other custom action. Only the standard delete (`actionsConfig.standard.delete`) gets the row's id.
