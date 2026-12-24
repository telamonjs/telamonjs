---
'@telamonjs/ui': patch
---

`WizardForm` with `showReview={false}`: "Finish" on the last step calls `onSubmit`. Before, it crashed and nothing was sent.
