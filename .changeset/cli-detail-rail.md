---
'@telamonjs/cli': minor
---

`generate module`: detail tabs carry icons, and a detail hub can put its sections on a rail.

- `detail.layout: 'rail'` (new, optional; default `'tabs'`) renders the hub's sections as a vertical rail with icons (`AdminPortal`) under the same one-line header. The page opens on an "All sections" launcher; `?tab=` picks a section, and only the open section is mounted. The definition is checked: `detail.layout` must be `'tabs'` or `'rail'`.
- `DetailTab` in a new `[id]/tabs.ts` gains `icon?: string` (a Lucide name) and `color?` (the icon's color on the rail). Every line the generator adds carries an icon: `FileText` for the `data` tab, the child module's icon for a sub-resource tab (its `menu.icon`, else its parent's). The horizontal tabs show them too.
- Existing apps need no migration: a `tabs.ts` created before icons gets its new lines without `icon`, and the regenerated page reads `icon`/`color` as optional, so it keeps type-checking.
- `telamonjs lint` (`no-crud-pages`) accepts an `[id]/page.tsx` hub that renders `AdminPortal` as well as `AdminTabs`.

The generated pages use only what `@telamonjs/ui` 1.29 already has (`AdminTabs` icons, `AdminPortal`, `useTabUrlSync({ allowNone })`): no ui upgrade is needed beyond the one `DetailHeader` already required.
