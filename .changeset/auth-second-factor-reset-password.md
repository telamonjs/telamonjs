---
'@telamonjs/ui': minor
---

Auth forms: `SignInForm` takes an optional `secondFactor` prop, a one-time-code step for apps whose credentials provider asks for a TOTP code (with a wrong-code message and optional recovery codes). New `ResetPasswordForm`, the page a reset link lands on: the new password twice, a minimum length, a success state and messages for invalid or expired links. Default messages in every locale.
