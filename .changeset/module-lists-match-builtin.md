---
'@telamonjs/cli': minor
---

`generate module` lists now look like the library's own lists: the header's create button is
`TabToolbar.AddButton` (plus icon, "New"); the empty state shows the module's icon, and the new
`list.empty: { title, description?, icon? }` gives it the module's own text (generated messages in every
locale); `list.status` tones become one map in `config.tsx` (`statusTones`) that colors the buttons' dots,
the status column (now a `StatusBadge`) and the dialog header badge alike, with untoned values neutral.
Regenerate to pick it up; the generated code needs the `@telamonjs/ui` minor released with it.
