---
tags: [telamonjs-ui]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Add a "Due date" column to the invoices list (src/app/admin/invoices). The dueDate field is a date without time in the database (Prisma @db.Date) and the API sends it as "2026-03-08T00:00:00.000Z". Some users already told us that on another screen the due date shows the previous day, so make sure this column doesn't.
