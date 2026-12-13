---
'@telamonjs/ui': patch
---

A cleared `float` field emits `null` (like `number`) instead of `0`, so an optional decimal is no longer saved as zero. The deferred URL cleanup after a dialog closes no longer runs when the app navigated to another route during the close delay.
