---
'@telamonjs/cli': minor
---

`telamonjs add admin invitations`: simultaneous requests answer 409 instead of a 500 or a duplicate. The `Invitation` model gains `pendingEmail`, a nullable unique that holds the email while the invitation is open, so the database allows one open invitation per email (an expired one gives its place to the next). Two accepts of one link, or an accept while the same email is created in Users, get the 409 "An account with this email already exists"; a resend or a revocation never overwrites an invitation accepted, revoked or resent meanwhile.

An app that already has the module and wants this copies the column, its migration and the changed files by hand: the command never rewrites a file that exists.
