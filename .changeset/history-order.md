---
'@telamonjs/queue': patch
---

`GET /v1/queue/history` and `/history/all` list the runs by when they ended, newest first. They were ordered by when the job was created, so a delayed or retried job showed out of place and could fall off the page.
