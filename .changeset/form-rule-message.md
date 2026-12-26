---
'@telamonjs/ui': patch
---

`AdminForm`: a rule between fields without a `path` (`schema.refine(check, 'The end is before the start')`) shows its message above the footer, where a failed submit shows its own, in tabs too. The form did not submit and said nothing. The alert is announced by a screen reader, and that of the previous submit goes away when a field blocks the next one.
