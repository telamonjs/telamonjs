---
'@telamonjs/cli': patch
---

New apps no longer declare `@radix-ui/*` packages. No file of the template imports them, and `@telamonjs/ui` brings its own with open ranges: the exact versions left two copies of Radix as soon as a newer one was published, and a confirmation opened over another dialog lost the focus (typed text did not stick, the confirm button stayed disabled).

An existing app does the same by hand, instead of raising the versions as the notes of 1.30.0 said: remove the `@radix-ui/*` packages it does not import from its `package.json`, then `pnpm install` and `pnpm dedupe`. `pnpm why @radix-ui/react-dismissable-layer -r` must show one version.
