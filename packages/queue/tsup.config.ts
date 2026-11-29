import { defineConfig } from 'tsup'

const ENTRIES = [
  'job-config',
  'contracts',
  'dashboard',
  'monitoring',
  'metrics',
  'utils',
  'scheduler',
  'http',
  'nestjs',
]

// ESM (.js) and real CommonJS (.cjs) per entry, with .d.ts / .d.cts, like
// @telamonjs/data: a CJS Nest app or ts-jest requires the .cjs instead of
// relying on Node's require(esm).
//
// - `splitting` for CJS too: code shared by several entries (the contracts
//   registry, the http error class the nestjs binding checks with instanceof)
//   must be one module, not a copy per entry.
// - `emitDecoratorMetadata` in tsconfig.json makes tsup compile through
//   @swc/core (esbuild emits no `design:*` metadata), which keeps the nestjs
//   handlers' param types and class names.
// - dependencies and peers stay external (tsup's default), so the dashboard's
//   @bull-board/express is only imported by the `./dashboard` chunk.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    ...Object.fromEntries(ENTRIES.map(name => [`${name}/index`, `src/${name}/index.ts`])),
  },
  format: ['esm', 'cjs'],
  splitting: true,
  dts: true,
  sourcemap: true,
  clean: true,
})
