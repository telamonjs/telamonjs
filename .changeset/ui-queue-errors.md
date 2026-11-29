---
'@telamonjs/ui': patch
---

The queue adapters (`createNestJSAdapter`, `createNextJSAdapter`) now throw an `Error` with the API's own message on a non-2xx response (superjson-wrapped `{ json: { message } }`, plain `{ message }`, or a class-validator message array) and the HTTP status on `error.status`, so the dashboard's toasts show "Invalid job config: …" instead of `Queue API error: 400 Bad Request - {"json":…}`. Bodies without a message keep the previous text.
