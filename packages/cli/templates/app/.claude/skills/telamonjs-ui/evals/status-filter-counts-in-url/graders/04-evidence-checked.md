---
type: llm
focus: trace
weight: 1
---

Before relying on a prop or type of @telamonjs/ui that it was not sure of (for example a count field on a toolbar option), the run checked it in `node_modules/@telamonjs/ui/dist` type definitions, and the final code uses no @telamonjs/ui prop that is absent from them.
