---
tags: [telamonjs-module]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Orders already have a module (telamonjs/modules/orders.ts, with a detail page). I need an "order events" log: every time an order changes status, the API should record a row with the old status, the new status and when it happened. Users must only be able to see these rows, in a tab of the order detail page, never create, edit or delete them. Set it up with the generator.
