---
'@telamonjs/cli': minor
---

`telamonjs lint`'s `i18n-untranslated` no longer reports values that are meant to stay the same as the source locale: list them in `messages/identical.json`, per target locale or `"*"`, as exact `values` or `keys` globs. Values made only of acronyms (`IMEI`, `{count} RFID`) are skipped on their own.
