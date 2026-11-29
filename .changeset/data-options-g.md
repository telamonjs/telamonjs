---
'@telamonjs/data': minor
---

`PrismaExceptionFilter({ rules })` overrides the status as well as the text per Prisma code,
`validation` or `default` (`{ P2025: { status: 410 } }`), and maps codes the filter leaves out
instead of answering them with the logged 500. `messages` keeps working as the text-only shorthand;
`rules[key].message` wins over it. The body's `error` now follows any status (`410` → `'Gone'`).
New type `PrismaErrorRule`.

`PrismaExceptionFilter({ logger })`: any object with `error(message, ...meta)` (an `ILogger` from
`@telamonjs/logger`, winston) logs the unmapped errors instead of Nest's `Logger`, as
`error(message, { error })`. Structural, no import needed.

`computeDiff(before, after, { strict: true })`: a value of another type is a change (`'1'` vs `1`,
`1n` vs `1`); the default still compares numeric strings as numbers. New `computeChanges(before,
after, options?)` returns the same diff as `{ before: {...changed}, after: {...changed} }` for audit
rows with before/after columns.

`redactPayload(value, { keys?, match?: 'contains' | 'exact' })`: `match: 'exact'` masks only whole
key names (case-insensitive, ignoring `-`/`_`) instead of any key containing a fragment. The array
form keeps working. New type `RedactPayloadOptions`. (It was already deep, through nested objects and
arrays; the docs now say so.)
