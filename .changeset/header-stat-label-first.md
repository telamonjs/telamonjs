---
'@telamonjs/ui': patch
---

The stats of dialog headers and of `DetailHeader` say what each value is: the label comes first, above the value in the cards and as "Type: Estimate" in the detail page badges (before: "Estimate Type"). Screen readers hear the same phrase. `label: ''` still shows the value alone.
