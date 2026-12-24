---
'@telamonjs/ui': patch
---

Dialogs with a function `title`: when the record fails to load, the dialog is named "Failed to load" instead of staying as "Loading...". The create dialog calls the function with the default values of the form (`{}` without them) where it showed "New" for any function; if the function throws, "New" is still the title. A `headerConfig` whose `title` is a function, shared with the view, shows the title of the create dialog there.
