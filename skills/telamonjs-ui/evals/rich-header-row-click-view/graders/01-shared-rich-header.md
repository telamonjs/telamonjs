---
type: llm
focus: trace
weight: 1
---

One `headerConfig` (typed `DialogHeaderConfig<...>`) is used by the view, edit and create dialogs, with a string `icon`, an `iconColor`, a `title` and `subtitle` read from the record, and a `badge` on the status field; create reuses it with a static title rather than keeping a plain title only.
