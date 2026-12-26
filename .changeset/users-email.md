---
'@telamonjs/cli': patch
---

New apps, single and monorepo: the users API and the sign-in treat an email the same way.

- The email is trimmed and put in lower case when a user is created or edited, and when someone signs in: `A@x.com` and `a@x.com` are one account.
- Two requests that take the same email at the same time answer 409 with the message of the check, instead of a 500 in the single app and of the generic "Duplicate record" in the monorepo.

Nothing changes in an app you already have: this code is yours. To adopt it, copy the new `api/usuarios` routes (or `modules/usuarios`) and the `authorize()` of `src/auth.ts` from a new app, and first put the stored emails in lower case, or whoever has capitals in theirs can no longer sign in. List the accounts that would collide, settle them by hand, then update the rest:

```sql
SELECT lower(trim(email)), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
UPDATE users SET email = lower(trim(email)) WHERE email <> lower(trim(email));
```

On MySQL, whose default collation ignores capitals, compare with `BINARY email <> lower(trim(email))`.
