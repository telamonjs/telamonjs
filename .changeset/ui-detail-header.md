---
'@telamonjs/ui': minor
---

- New `DetailHeader` (and `DetailHeaderProps`): the one-line header of a record's page, the height of `AdminHeader` and drawn by it, from a `DialogHeaderConfig` and the record. Icon, title and the subtitle under it; the status (`badge`) as a toned `StatusBadge` and each `stats` item as a compact badge ("2 pets", with `value`, `hidden` and `href` resolved as in the dialogs) right after the title, wrapping under it on narrow screens; at the right, always in this order, `config.actions`, the `actions` prop and the maximize button (the `ShellPage` fullscreen, `maximizable`, default on).
- `AdminHeader` gains `badges` (rendered after the title) and its `description` also takes any ReactNode.
