---
'@telamonjs/queue': minor
---

Each entry of `GET /v1/queue/health` has `failureStreak`: `{ count, since, atLeast }`, the jobs that failed in a row after the last completed one, however long ago (a daily job that failed at night still shows it in the morning). A job counts once, not once per attempt, and `atLeast` says retention may have dropped older failures. It is `null` when the latest outcome is a success, and when no completed job is retained (`removeOnComplete: true`, or a queue that never succeeded). `status` and the Prometheus gauges do not change.
