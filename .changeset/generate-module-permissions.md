---
'@telamonjs/cli': patch
---

`generate module`: `permissions: { read?, write? }` set (or changed) after a module was first generated now reaches every generated place. The regeneration drops the module's default `<name>.read` / `<name>.write` codes that no module uses any more from the permission catalog, and updates the permission of the existing parent tab and menu lines. `--check` reports the old lines until then.
