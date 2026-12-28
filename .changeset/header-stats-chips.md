---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`stats.position: 'chips'` in a `DialogHeaderConfig` shows the numbers of a dialog header as small badges under the subtitle ("Orders: 3"), wrapping, on a phone too. `headerStatsPosition='chips'` on `DialogDefaultsProvider` does it for every dialog of the app; a header's own `position` wins. The badges are the ones `DetailHeader` already shows.
