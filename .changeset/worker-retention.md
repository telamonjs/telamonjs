---
'@telamonjs/queue': minor
---

A worker keeps the newest 100 completed and 500 failed jobs when a job carries no retention of its own. Until now only the base `Job.options` said so: a class that declares its own `options` without `removeOnComplete`, or a job added through the raw queue (a repeatable, a job scheduler), kept every finished run, and a frequent schedule could fill Redis. The class's `removeOnComplete` / `removeOnFail` now apply to those jobs as well; set them to `false` to keep everything. Finished jobs over the limit are removed as the next ones finish.
