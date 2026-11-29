---
'@telamonjs/cli': minor
---

New entry point `@telamonjs/cli/module`: the types of a module definition file (`defineModule`, `defineConfig`, `definePreset`, and `ModuleMeta`, augmentable for preset keys), read by `telamonjs generate module`. This adds the package's first `exports` map: the bins are unchanged, but deep `@telamonjs/cli/dist/*` imports are no longer reachable.
