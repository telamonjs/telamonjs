---
'@telamonjs/ui': patch
---

A rule between fields (`refine`/`superRefine`, "the end is after the start") runs in the browser also when a field hidden by `visibleWhen` fails the schema: zod skipped it, and the form was sent with the wrong dates. A complaint with no message under a field on screen (no `path`, or the `path` of a field that is not in the form) does not block, and neither does a rule that throws on the empty hidden field.
