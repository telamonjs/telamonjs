---
tags: [telamonjs-ui]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

On the orders list (src/app/admin/orders), add a status filter above the table with one button per status (open, paid, canceled) and the number of orders in each status next to its label, with a colored dot. When I pick a status and reload the page or send the link to someone, the list has to open with the same filter.
