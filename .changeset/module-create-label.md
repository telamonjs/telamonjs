---
'@telamonjs/cli': minor
---

`generate module`: with `label.new`, the create button of the list reads it ("New order") instead of "New", in the page header and in a parent's tab. `config.tsx` sets `list.createLabel`, which `config.custom.tsx` can change for both. The output changes for every definition that already has `label.new`, and needs `@telamonjs/ui` >= 1.75.0: update it, then regenerate. Definitions without `label.new` generate the same files.
