---
type: llm
focus: trace
weight: 1
---

The due date cell is formatted with `useFormat().civilDate` from `@telamonjs/ui/i18n`, or, only if the run showed that the installed @telamonjs/ui type definitions lack `civilDate`, with a single helper that formats in the UTC time zone and carries a `// TODO(telamonjs)` comment.
