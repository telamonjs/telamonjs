---
'@telamonjs/ui': patch
---

A late URL write (the debounced search of a `urlSync` `ListPage`, any `useUrlSync` setter) no longer brings back the previous tab. Writes from different components did not see each other while a navigation was loading, so the search put the old `?tab` back. A write now builds on the URL as it is at that moment, including a change made with `window.history`, and does nothing after the user moved to another page. When it interrupts a tab change that is still loading, it keeps that tab's history entry, so Back returns to the previous tab.
