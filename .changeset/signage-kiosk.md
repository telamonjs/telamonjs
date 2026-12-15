---
'@telamonjs/ui': minor
---

`SignagePanel` and `KioskLayout` in `@telamonjs/ui/business`: two full-screen, shell-less components. `SignagePanel` is a call display for a TV: the current call huge in a polite live region, earlier calls beside it (`historySize`, default 5), an offline banner (`connected={false}`), an optional `HH:mm` clock, and a `chime` played on each new `current.id`, with a "Tap to enable sound" button whenever the browser blocks audio. `KioskLayout` wraps a touch kiosk: larger text, no selection or context menu, 64px touch targets for buttons and links, and `onIdle` after `idleTimeoutSeconds` without input. New i18n keys `business.signage.*` in en, pt-BR and es.
