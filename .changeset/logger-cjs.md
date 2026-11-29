---
'@telamonjs/logger': patch
---

Real CommonJS output: the package now ships `dist/index.cjs` with `dist/index.d.cts` next to the ESM `.js`/`.d.ts`, and `exports.require` points to it (built with tsup, like `@telamonjs/data`). A CommonJS app no longer depends on Node's `require(esm)`, and Jest with ts-jest no longer needs `@telamonjs/logger` in `transformIgnorePatterns`.
