---
'@telamonjs/cli': minor
---

`telamonjs add admin invitations`: the invitation email is written in the app's default locale, date included, instead of fixed English. Its text is `convites.email` in the messages (pt-BR, en and es) and its layout is one small file: `src/lib/invitation-email.ts`, or `modules/invitations/invitation.email.ts` in the monorepo's API, which compiles the web app's locale and messages in. An app that dropped a locale gets only the ones it has.
