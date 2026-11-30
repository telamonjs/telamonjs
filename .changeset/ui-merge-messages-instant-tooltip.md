---
'@telamonjs/ui': minor
---

`mergeTelamonjsMessages(locale, appMessages)` from `@telamonjs/ui/i18n` merges the app's messages into the library's key by key, so an app can replace one `telamonjs.*` text and keep the rest of the namespace (a plain spread drops it). `setupZodLocale` merges the same way. `AppProviders` takes `instantTooltip: false` to leave out the instant hover hint, for apps with their own global tooltip.
