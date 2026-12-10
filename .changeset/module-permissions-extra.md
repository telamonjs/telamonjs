---
'@telamonjs/cli': minor
---

`generate module`: `permissions.extra: [{ code, description }]` declares codes the module's hand-written code uses, such as a custom endpoint or the writes of a `readOnly` module. Each gets a catalog line in `rbac.ts` and is never dropped as a stale default. Before this, a run removed a hand-added `<name>.write` from a read-only module.
