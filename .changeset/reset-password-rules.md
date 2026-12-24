---
'@telamonjs/ui': minor
---

`ResetPasswordForm` takes `submitLabel`, the text of the submit button (it stays while saving, beside the spinner), and `renderRules({ password, confirm })`, your password rules before the button, updated as the person types. The rules describe the password field for screen readers and replace the "minimum N characters" hint; `minLength` is still validated.
