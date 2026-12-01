---
'@telamonjs/ui': minor
---

Forms with two or more stacked sections now show each section's `label` as a heading (`h3`, naming the
section's group), with its `icon` beside it and its `description` under it; a single section stays
untitled, since the dialog or page title names it. `FormSection.icon` accepts a Lucide icon name
(`'MapPin'`), resolved like the dialog header icons, and tabs (`useTabs`) use it instead of the generic
icon. Default placeholders keep acronyms and only lowercase the label's first letter: "Digite CEP",
"Digite nome curto", "Digite e-mail do contato" (text, textarea, multiselect and the column filter
search). The currency field now honors its `placeholder`.
