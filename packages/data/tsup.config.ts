import { defineConfig } from 'tsup'

// ESM (.js) and real CommonJS (.cjs) per entry, with .d.ts / .d.cts, like @telamonjs/auth:
// a CJS Nest app or ts-jest requires the .cjs instead of relying on Node's require(esm).
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'prisma/index': 'src/prisma/index.ts',
    'nest/index': 'src/nest/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  external: ['@nestjs/common', 'rxjs'],
})
