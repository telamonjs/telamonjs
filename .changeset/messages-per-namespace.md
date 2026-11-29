---
'@telamonjs/cli': minor
---

`telamonjs lint`, `generate crud` and `add admin` read `messages/<locale>/<namespace>.json`: when `messages/pt-BR/` is a directory, `i18n-untranslated` checks every namespace file, a new module's messages get their own file, and keys added to an existing namespace are merged into its file. The single `messages/<locale>.json` layout is unchanged and stays the template default.
