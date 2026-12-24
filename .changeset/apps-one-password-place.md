---
'@telamonjs/cli': minor
---

Generated apps have one place for passwords: `hashPassword()` and `verifyPassword()` in `src/password.ts` (`@<name>/shared/password` in the monorepo), used by the seed, the sign-in, the users module and the invitations, and `MIN_PASSWORD_LENGTH` in `src/lib/password-policy.ts`, read by the server and by the forms. An app changes the algorithm or the minimum in one line. Hashes already stored keep working.

In a new app the users module now asks for at least 8 characters, as the invitations already did (it was 5). `telamonjs add admin invitations` adds the files to an app generated before them, with a warning that the rest of that app still hashes on its own.
