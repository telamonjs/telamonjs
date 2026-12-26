---
"@telamonjs/queue": minor
---

The `schema` of a job contract can be of zod 3 or of zod 4. The package depends on `^3.25.76 || ^4.0.0`, so that it uses the zod the app already has: a second copy is not installed, and a `ZodError` it throws is `instanceof` the one the app imports. On zod 3 nothing changes. On zod 4 the texts of a validation error are the ones of zod 4. `dlqRetention.maxAge: Infinity` is taken on both.
