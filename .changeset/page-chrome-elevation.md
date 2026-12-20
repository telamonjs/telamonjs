---
'@telamonjs/ui': minor
---

Page chrome: the page header and the toolbars under it now read as one band that sits above the content.

- `AdminHeader` (both densities), the `AdminTabs` strip, `TabToolbar` and the `ListPage` toolbar (desktop, phone and the active-filter row) each keep one 1px bottom border, never a top one, so header and toolbar are separated by a single line.
- Only the bottom edge of that band casts a soft shadow onto the content (tuned for dark mode): the header when there is no toolbar, else the last toolbar, also when the toolbar is the first child of a section's scrolling content. The parts carry `data-slot="page-header" | "page-tabs" | "page-toolbar"`.
- Turn the shadow off for a full-bleed map or canvas with `<ShellPage chromeShadow={false}>`, or `data-chrome-shadow="off"` on any ancestor. The borders stay.
- The `AdminHeader` docs no longer suggest `className="border-b-0"` under a toolbar: drop that override to get the separating line back.

New `AdminHeaderDefaultsProvider`: `titleAddon={({ title, density, nested }) => ReactNode}` renders a control (e.g. "pin this page") right after the title of every page-level `AdminHeader` and `DetailHeader`, on the title's line. Nested headers (in a section, under `SectionProvider`, or in an embedded `ListPage` header) are skipped unless `includeNested`. A header's own `titleAddon` prop replaces the default; `titleAddon={null}` hides it.
