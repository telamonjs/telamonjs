---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

New entry point `@telamonjs/ui/testing`, for the tests of an app: `submittedValues(config.form, typed)` answers what the form hands to `onSubmitValues` (`{ values }`), or the message of each field when it does not send (`{ errors }`). It runs the code of `AdminForm`'s own submit (conversions of the schema, fields hidden by `visibleWhen`, untouched switches, date limits) without a DOM and without Next.js.
