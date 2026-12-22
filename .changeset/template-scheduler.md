---
'@telamonjs/cli': patch
---

The scheduler example of a new monorepo app uses `upsertJobScheduler` with a retention, instead of a raw repeatable that kept every finished run in Redis.
