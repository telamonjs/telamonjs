---
'@telamonjs/ui': minor
---

The select filter of the toolbar (`displayMode: 'select'`, `TabToolbar.FilterSelect`, and the dropdown the status buttons become when the row does not fit) is a real list: a `listbox` with `option`s, driven with the arrows, Home, End, Enter, Escape and by typing the first letters. It opens with the focus on the selected option and gives it back to the button. The button's accessible name says the filter and its value ("Status: Open"). It still opens on hover, and no longer takes the focus from a field someone is typing in. On touch, the menus that open on hover no longer close by themselves shortly after a tap inside them.

**E2E tests that look for these options by role have to change**: they were `button`s with `aria-pressed`, now they are `option`s with `aria-selected`: `getByRole('option', { name: 'Open' })`. The test ids `filter-select-option-<value>` are the same.

Each button of a `ListPage` filter has a test id of its own, `filter-select-trigger-<key>`. The shared `toolbar-filter-select-trigger` still finds it, by text or to click; there it is now the element right inside the button, so check attributes (`aria-expanded`) and classes on the new one.
