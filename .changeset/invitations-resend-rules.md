---
'@telamonjs/cli': minor
---

`telamonjs add admin invitations`: a resend checks the rules of the creation again, for whoever resends. Roles that grant more than they hold are a 403, an email that became a user in the meantime is a 409, and an invitation is resent at most 5 times (`MAX_RESENDS`, beside `INVITATION_TTL_DAYS`): after that, revoke it and invite again.
