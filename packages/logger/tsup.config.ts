import { defineConfig } from 'tsup'

// ESM (.js) and real CommonJS (.cjs), with .d.ts / .d.cts, like @telamonjs/data:
// a CJS app or ts-jest requires the .cjs instead of relying on Node's require(esm).
export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
})
