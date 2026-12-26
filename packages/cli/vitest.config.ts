import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: [
      // The invitation email (templates/admin/invitations/app) imports the app's messages,
      // where `add admin` merges the module's: its tests read the module's own
      {
        find: /^\.\.\/\.\.\/messages\/([\w-]+\.json)$/,
        replacement: fileURLToPath(new URL('./templates/admin/invitations/messages/$1', import.meta.url)),
      },
    ],
  },
  test: {
    environment: 'node',
    // An app has zod 3 or zod 4: the suites that compile or run a schema of the templates and of
    // the generators run on both (the tsc ones read ZOD, see src/commands/__fixtures__/zod-paths.ts)
    projects: [
      { extends: true, test: { name: 'zod3', include: ['src/**/*.test.ts'] } },
      {
        extends: true,
        resolve: { alias: [{ find: /^zod$/, replacement: 'zod4' }] },
        test: {
          name: 'zod4',
          env: { ZOD: 'zod4' },
          include: [
            'src/commands/template-*.test.ts',
            'src/commands/create.test.ts',
            'src/commands/generate/__tests__/crud-compile.test.ts',
            'src/commands/generate/module/web/web.test.ts',
          ],
        },
      },
    ],
    // The compile guard shells out to `tsc --noEmit` against the full
    // telamonjs-ui type graph -- slower than a unit test.
    testTimeout: 60000,
  },
})
