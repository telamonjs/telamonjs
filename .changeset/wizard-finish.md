---
'@telamonjs/ui': patch
---

The `wizard` field type:

- With `showReview: false`, "Finish" on the last step calls its `onSubmit`. Before, it crashed and nothing was sent.
- It no longer renders a `<form>` inside the form (a hydration error), and Enter in one of its inputs does not submit the form around it.
