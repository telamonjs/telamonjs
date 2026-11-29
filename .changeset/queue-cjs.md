---
'@telamonjs/queue': minor
---

Real CommonJS output: every entry (`.`, `./job-config`, `./contracts`, `./dashboard`, `./monitoring`, `./metrics`, `./utils`, `./scheduler`, `./http`, `./nestjs`) now ships `.cjs` with `.d.cts` next to the ESM `.js`/`.d.ts`, and `exports.require` points to it (built with tsup, like `@telamonjs/data`). A CommonJS Nest app no longer depends on Node's `require(esm)`, and Jest with ts-jest no longer needs `@telamonjs/queue` in `transformIgnorePatterns`. Code shared by several entries stays one module in each format, so classes (the error hierarchy, `QueueHttpError`) are the same object whichever entry you import them from.

`typesVersions` now maps every subpath, so TypeScript with `moduleResolution: node` resolves `@telamonjs/queue/http`, `/nestjs`, `/contracts` and the rest without `paths` aliases.
