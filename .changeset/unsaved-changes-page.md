---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

Leaving a page with unsaved changes asks first, with the same "discard changes?" question that closing the dialog already had.

- **The default changes for the create, edit and view-portal dialogs:** with something typed in them, a link or a `router.push` to another page, the browser's Back and Forward, a change of the tab under the dialog (`useTabUrlSync`) and closing or reloading the browser tab now ask. Staying leaves the address, the dialog and the text as they were. If you had your own `beforeunload` or link handler for this, remove it, or the user is asked twice.
- `useUnsavedChangesGuard({ page: true })` does the same for a form that is the page. It is off by default. `params: ['tab']` names the query params that take the form off the screen; changes of the others never ask.
- A successful save never asks, nor does a `router.push` in `onSuccess`. `AdminForm` now calls `onDirtyChange(false)` before `onSuccess` and when it leaves the screen, and after a save the next changes count from what was saved.
- Keep `<AppProviders>` in the root layout: links and closing the tab are covered anywhere, but Back needs the guard to be there from the first load.
