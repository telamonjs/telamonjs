---
'@telamonjs/cli': minor
---

`telamonjs add admin invitations`: the mail port gets the open transaction, `send(message, { tx })` of `MailSender` in the monorepo and `sendMail(message, { tx })` in the single app. An app that queues its email (an outbox table) writes the message through `tx`, so the invitation and its email are saved together. The console sender, and one that talks to a mail server, ignore it.
