---
'@telamonjs/cli': minor
---

`generate module`: a module can go without a menu entry. `menu: { entry: false }` in a definition skips that module, and `menu: false` in `telamonjs.config.ts` skips all of them, for an app whose menu is written by hand and has no `src/config/menu.ts`. Nothing is written and nothing is warned; `menu.icon` still heads the module's page and dialogs. An entry an earlier run wrote is not removed.
