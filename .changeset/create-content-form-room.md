---
'@telamonjs/ui': patch
---

A `CreateForm` (or `AdminForm`) returned by `dialogs.create.renderContent` sits in the dialog as the library's own form does: its footer is the bottom of the dialog, with no strip under it, and on a phone the form that is the whole content fills the screen with one padding, not two.
