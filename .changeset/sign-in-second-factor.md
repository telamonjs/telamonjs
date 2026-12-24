---
'@telamonjs/ui': minor
---

Default change in the second-factor step of `SignInForm`: an error other than `secondFactor.invalidCode` (or `secondFactor.code` again) now goes back to the password, with `errorMessages[code]` or the usual message. Before, the form stayed on the code step. To stay on the step for a code your server throws for a wrong code, name it in `invalidCode`; there is no option to stay for the others.

Also on that step:

- It shows the identifier as typed, and "Back" now reads "Use another account" and empties the password. To keep the old text, set the message `telamonjs.auth.secondFactorBack`.
- A refused code is never sent again, and only one request runs at a time. A failed request keeps the code, which may be sent again. When `onSuccess` or the navigation throws after the server accepted the sign-in, the code is spent: the field is emptied.
- The caret of `InputOTP` blinks: the Tailwind preset now has the `caret-blink` animation (off with reduced motion).
- A wrong code no longer shows `errorMessages.CredentialsSignin` ("wrong password"): it shows `errorMessages[invalidCode]` or "Invalid code".
- New options: `title`, `errorMessage`, `recovery.errorMessage` and `lostAccess`.
