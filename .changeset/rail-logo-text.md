---
'@telamonjs/ui': minor
---

`AdminShell`, rail layout:

- `navigation.logoText` writes a name beside the logo in the top bar and in the drawer. The image is then decorative, so the name is read once. It starts at the left of its block, ends in "…" when it does not fit, and goes away while the panel is collapsed.
- `navigation.collapsed` and `navigation.onCollapsedChange` collapse the panel from the app, for a page that wants the width. With `collapsed: undefined` the panel is as the person left it.
