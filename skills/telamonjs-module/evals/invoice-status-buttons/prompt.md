---
tags: [telamonjs-module]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Our invoices table already has data. Add a status to invoices (open, paid, cancelled). On the invoices list I want one button per status with how many invoices are in each, and the list should open on "open". Paid in green, cancelled in red. The module is telamonjs/modules/invoices.ts.
