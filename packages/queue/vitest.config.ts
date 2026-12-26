import { globSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

// The suites that build a schema, or reach the ones of the package
const zodSuites = globSync('src/**/*.test.ts', { cwd: __dirname }).filter(
  file =>
    /(http\/config|core\/(QueueManager|FlowProducer))\.test\.ts$/.test(file) ||
    /from 'zod'/.test(readFileSync(resolve(__dirname, file), 'utf8'))
)

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['src/test/setup.ts'],
    // An app has zod 3 or zod 4: what depends on it runs on both, one after the other (they share the Redis)
    projects: [
      { extends: true, test: { name: 'zod4', include: ['src/**/*.{test,spec}.ts'] } }, // Co-localized tests
      {
        extends: true,
        resolve: { alias: { zod: 'zod3' } },
        test: { name: 'zod3', include: zodSuites, sequence: { groupOrder: 1 } },
      },
    ],
    exclude: ['node_modules', 'dist', '__tests__/**'], // Exclude old tests dir
    testTimeout: 30000, // 30s for integration tests with Redis
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'node_modules/',
        '__tests__/', // Old test directory
        'src/**/*.test.ts', // Test files
        'src/**/*.spec.ts',
        'src/test/**', // Test infrastructure
        'dist/',
        'examples/',
        'docker/',
        '*.config.*',
        'src/**/index.ts', // Barrel exports
        'src/**/types.ts', // Type definitions
      ],
      all: true,
      // Coverage thresholds
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
  },
})
