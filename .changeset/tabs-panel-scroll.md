---
'@telamonjs/ui': minor
---

A tab of `AdminTabs` taller than the screen scrolls inside its panel, so the header (`DetailHeader`, `AdminHeader`) and the tab strip stay on screen; before, the whole page scrolled them away. A list with its own scroller still scrolls once. `ContentTabs` with `fillHeight` scrolls the panel too, where it used to clip what did not fit.
