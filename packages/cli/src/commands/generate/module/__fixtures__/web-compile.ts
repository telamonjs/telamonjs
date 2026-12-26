/**
 * Type-checks the generated web files of `generate module` with `tsc --noEmit`
 * against the real @telamonjs/ui. `web` must live under packages/cli so
 * @telamonjs/ui, zod and react-query resolve from its node_modules.
 */
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { zodPaths } from '../../../__fixtures__/zod-paths.js'

export function typeCheckWeb(web: string): void {
  // Stand-ins for what the template app provides; the generator only imports them.
  const lib = join(web, 'src/lib')
  mkdirSync(join(lib, 'api'), { recursive: true })
  writeFileSync(
    join(lib, 'api/client.ts'),
    // Same signatures as templates/monorepo/apps/web-overlay/src/lib/api/client.ts
    `export declare function apiGet<T>(path: string, errorMessage?: string): Promise<T>
export declare function apiPost<T>(path: string, data: unknown, errorMessage?: string): Promise<T>
export declare function apiPatch<T>(path: string, data: unknown, errorMessage?: string): Promise<T>
export declare function apiDelete(path: string, errorMessage?: string): Promise<void>
`
  )
  writeFileSync(
    join(lib, 'api/usuarios-client.ts'),
    `import type { PaginatedResponse, PaginationParams } from '@telamonjs/ui'
export interface Usuario { id: string; name: string | null }
export declare const usuariosApi: { list: (params: PaginationParams) => Promise<PaginatedResponse<Usuario>> }
`
  )
  // Same signatures as templates/app/src/lib/permissions.ts and src/hooks/use-session.ts (the detail hub's tab filter)
  writeFileSync(
    join(lib, 'permissions.ts'),
    'export declare function can(user: { permissions?: string[] } | null | undefined, permission: string): boolean\n'
  )
  mkdirSync(join(web, 'src/hooks'), { recursive: true })
  writeFileSync(
    join(web, 'src/hooks/use-session.ts'),
    'export declare function useSession(): { user: { permissions?: string[] } | undefined; isLoading: boolean; isAuthenticated: boolean }\n'
  )
  writeFileSync(
    join(lib, 'icons.ts'),
    "import { Circle, type LucideIcon } from 'lucide-react'\nexport function getIcon(_name: string): LucideIcon {\n  return Circle\n}\n"
  )
  writeFileSync(
    join(web, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        lib: ['dom', 'dom.iterable', 'esnext'],
        skipLibCheck: true,
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'preserve',
        target: 'ES2017',
        // the template's alias of the shared package (@acme in every fixture)
        paths: { ...zodPaths(), '@/*': ['./src/*'], '@acme/shared/*': ['../../packages/shared/src/*'] },
      },
      include: ['src/**/*.ts', 'src/**/*.tsx'],
    })
  )
  try {
    execSync('npx tsc --noEmit -p tsconfig.json', { cwd: web, stdio: 'pipe' })
  } catch (error) {
    throw new Error(`generated web files failed to type-check:\n${String((error as { stdout?: unknown }).stdout ?? error)}`)
  }
}
