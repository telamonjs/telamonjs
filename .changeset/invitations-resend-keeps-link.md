---
'@telamonjs/cli': patch
---

`telamonjs add admin invitations`: a resend whose email fails keeps the previous link working and answers 502 with the same message as the creation (it used to replace the token first, so the old link died, the new one reached nobody and the caller got a 500). Both now send the email inside the transaction that stores the token.
