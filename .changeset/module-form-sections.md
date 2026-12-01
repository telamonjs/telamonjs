---
'@telamonjs/cli': minor
---

`generate module` definitions take `form: { sections?, tabs? }`: titled sections
(`[{ label, description?, icon?, fields }]`) that group the create/edit form, each field in exactly one
section (a field missing from every section is refused), and `tabs: true` for a tab per section in both
dialogs. Fields take `placeholder` (not on `boolean`), the input's placeholder. Section texts and
placeholders are source-language text written to every locale like labels. Without `form.sections` the
output is unchanged. Regenerate to pick it up; the section headings and icons need the `@telamonjs/ui`
minor released with it (older versions compile but show no headings).
