---
'@telamonjs/cli': patch
---

commander 15. The CLI and generated apps now declare Node `>=22.12.0`, the floor commander 15 declares. Commands that take no arguments reject extra ones (`error: too many arguments`) instead of ignoring them.
