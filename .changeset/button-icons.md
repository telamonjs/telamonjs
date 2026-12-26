---
'@telamonjs/ui': minor
---

`buttonIcons: false` takes the icons off Cancel and the submit button of a form: per dialog (`dialogs.create`, `dialogs.edit`, and `dialogs.view` for the section forms of the portal), as a prop of `CreateDialog`, `EditDialog`, `ViewPortalDialog`, `AdminForm`, `CreateForm` and `EditForm`, or for the whole app with `<DialogDefaultsProvider buttonIcons={false}>`, where a dialog of its own can still turn them on. The default is unchanged: the buttons have their icons.
