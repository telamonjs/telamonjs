---
'@telamonjs/ui': minor
---

`ZustandForm` follows the other forms: `onDirtyChange` for the guard of a page (`useUnsavedChangesGuard({ page: true })`), and `buttonIcons`, by default the app's (`DialogDefaultsProvider`).

**The default changes**: a dialog of the library with a `ZustandForm` in it asks before what was typed and not saved is lost, and the form drops the icons of Cancel and submit in an app with `buttonIcons={false}`.
