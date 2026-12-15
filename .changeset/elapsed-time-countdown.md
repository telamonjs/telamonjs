---
'@telamonjs/ui': minor
---

`ElapsedTime` and `Countdown` in `@telamonjs/ui/business`: live time displays on one shared page clock. `ElapsedTime` is a pill with the time since `since` ("7 min", "1 h 05", "2 d 3 h"), colored by `thresholds`. `Countdown` ticks to `until` (`mm:ss`, `h:mm:ss`), calls `onExpire` once per `until`, and announces only milestones (whole minutes, 30 s, 10 s, expiry) in a polite live region.
