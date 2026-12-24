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
    include: ['src/**/*.test.ts'],
    // The compile guard shells out to `tsc --noEmit` against the full
    // telamonjs-ui type graph -- slower than a unit test.
    testTimeout: 60000,
  },
})
