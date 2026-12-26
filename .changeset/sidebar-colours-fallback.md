---
'@telamonjs/ui': patch
'@telamonjs/cli': patch
---

The phone drawer of the classic `AdminShell` is no longer see-through in an app that defines no sidebar colours, such as every app the CLI generated so far.

- `@telamonjs/ui/tailwind-preset`: each `--sidebar-*` falls back to the variable of the theme (`--sidebar-background` to `--background`, `--sidebar-accent` to `--accent`, and so on). An app that sets them looks the same.
- An app whose `tailwind.config` does not use the preset gets the drawer in `--background`. To have the hover and the active item of the menu too, add `presets: [telamonPreset]` (`import telamonPreset from '@telamonjs/ui/tailwind-preset'`).
- New apps from the CLI use the preset.
