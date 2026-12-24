---
'@telamonjs/ui': minor
---

A queue opens in place in the queues table of the jobs dashboard. An arrow before the name (none on a queue that never ran) shows the last error, the last 12 runs, how many failures in a row and since when, and the buttons "Run now" (dispatchable queues, not when read-only) and "View log" (the details of the newest run; each run opens its own). Several queues may be open, and the runs are read only while one is.

`rowAction` on `QueueTabbedDashboard` and `QueueDashboard` adds a button or link of your own there: `rowAction={name => <Link href={`/admin/jobs/${name}`}>History</Link>}`. It is drawn with `readOnly` too.

The failures in a row need the `failureStreak` of the health endpoint, new in this release of `@telamonjs/queue`, and `QueueTabbedDashboard`. Everything else works with the previous server version.

On a phone or a tablet (below `lg`) the Real-time tab scrolls as one page: the queues panel is as tall as its content instead of a slice of the screen, and the jobs list keeps a height of its own.
