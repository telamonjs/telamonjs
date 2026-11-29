---
'@telamonjs/cli': patch
---

Generated apps mount `@telamonjs/ui`'s `AppProviders` in `src/components/providers/app-providers.tsx` instead of wiring next-intl, the i18n context, the session and React Query by hand. Icon-only buttons (row actions with a `tooltip`) now show their hint on hover right away, and the theme provider is in place.
