---
tags: [telamonjs-module]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The invoices list (telamonjs/modules/invoices.ts) should feel richer: clicking an invoice should open it read-only with a way to edit from there, and its dialogs should have a green header that shows the invoice number, the status and, when viewing, the total and the due date as highlighted numbers.
