---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The `description` of a form field can be a function of the form's values: `description: values => (values.type === 'monthly' ? msg('orders.dueMonthly') : undefined)`. It follows what is typed, only that field renders again, and a screen reader reads the text of the moment. In `AdminForm` and every form over it, `WizardForm`, `BaseForm` and `ZustandForm`.

Code of yours that reads `field.description` as a text now has to deal with the function.
