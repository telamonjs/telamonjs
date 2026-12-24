---
'@telamonjs/ui': patch
---

`ListPage`: `router.push` inside `mutations.create`, `update` or `delete` `onSuccess` is no longer lost when the dialog has a `urlParam` and the new screen takes more than 300 ms to arrive. The dialog leaves the address before your `onSuccess` runs, instead of after, where it cancelled your navigation.
