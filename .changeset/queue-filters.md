---
'@telamonjs/ui': minor
---

The queues table of the jobs dashboard has filters above the groups, each with its count: "Needs attention", "Up to date", "Paused" and "All". With one on, the groups that match show open; "All" brings back what was open before. They need the health endpoint (`getHealth` on the adapter), like the status dots.

A queue whose latest outcome is a failure now reads "Failing" however old that failure is: its dot, its badge and the dot of its group said "OK" one hour after it. The `status` served by the API does not change, nor do the alerts built on it.
