---
"@telamonjs/ui": minor
---

An app can be on zod 3 or on zod 4 (peer `^3.0.0 || ^4.0.0`). On zod 3 nothing changes. On zod 4 the forms work the same, types included:

- a hidden field that the schema refuses does not stop the form, the rules between the visible fields still run and their values still leave converted (a price in cents);
- a section edited in `ViewPortalDialog` is validated by its own fields of the whole schema. As on zod 3, a schema with rules between fields (`refine`/`superRefine`) gives no validation to the section: pass `edit.validation`;
- `setupZodLocale` and `AppProviders` translate the messages of zod;
- `cpf()`, `cnpj()`, `uniqueCPF()` and the others have the type that `z.string().refine()` has in the zod of the app.
