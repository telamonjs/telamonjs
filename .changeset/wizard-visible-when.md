---
'@telamonjs/ui': minor
---

The `wizard` field type honours `visibleWhen` of the fields and sections of its steps, as `AdminForm` does: a hidden field is not rendered, does not block Next, and its value is left out of the review, `onExit`, `onEnter` and `onSubmit`. A step whose sections are all hidden is skipped and leaves the stepper. Before, `visibleWhen` was ignored in a wizard.

In a wizard and in `AdminForm`, a value is now kept when two fields share its name and only one of them is hidden (two variants of a field); before, it was dropped from the submit.
