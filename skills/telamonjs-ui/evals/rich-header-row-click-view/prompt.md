---
tags: [telamonjs-ui]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The orders list (src/app/admin/orders) looks bare: the create and edit dialogs only say "Order" on a white header, and clicking a row does nothing. Make clicking a row open the order read-only, with a way to edit it from there, and give the dialogs a proper header with an icon, the order number, the customer, the status and the total.
