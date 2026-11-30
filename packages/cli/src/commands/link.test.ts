import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { link, unlink } from './link'

const dir = mkdtempSync(join(tmpdir(), 'telamonjs-link-'))
// a checkout ahead of npm: its version was never published
const checkout = join(dir, 'telamonjs')
const write = (file: string, json: unknown) => {
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n')
}
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const commit = (cwd: string) => {
  const git = (...args: string[]) => execFileSync('git', args, { cwd })
  git('init', '-q')
  git('add', '.')
  git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'init')
}

beforeAll(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.stubEnv('TELAMONJS_UI', undefined)
  write(join(checkout, 'packages/ui/package.json'), {
    name: '@telamonjs/ui',
    version: '1.0.9',
    dependencies: { '@telamonjs/data': 'workspace:^', '@telamonjs/logger': 'workspace:^', clsx: '^2.1.1' },
    peerDependencies: { react: '^19.0.0' },
  })
  write(join(checkout, 'packages/logger/package.json'), { name: '@telamonjs/logger', version: '1.0.9' })
  write(join(checkout, 'packages/data/package.json'), { name: '@telamonjs/data', version: '1.0.9' })
  write(join(checkout, 'packages/queue/package.json'), {
    name: '@telamonjs/queue',
    dependencies: { '@telamonjs/logger': 'workspace:^' },
    peerDependencies: { bullmq: '^5.0.0' },
  })
  write(join(checkout, 'packages/auth/package.json'), { name: '@telamonjs/auth', peerDependencies: { '@nestjs/common': '^11.0.0' } })
  write(join(checkout, 'packages/cli/package.json'), { name: '@telamonjs/cli' })
})
afterAll(() => {
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true, force: true })
})

describe('telamonjs link / unlink', () => {
  it('single app: edits ./package.json and restores the committed range', () => {
    const app = join(dir, 'single')
    const file = join(app, 'package.json')
    write(file, { name: 'single', dependencies: { '@telamonjs/ui': '^1.0.1' } })
    commit(app)
    const original = readFileSync(file, 'utf8')

    link({ cwd: app, ui: join(checkout, 'packages/ui') })
    expect(read(file)).toEqual({
      name: 'single',
      dependencies: { '@telamonjs/ui': 'file:../telamonjs/packages/ui' },
      dependenciesMeta: { '@telamonjs/ui': { injected: true } },
      pnpm: {
        overrides: {
          '@telamonjs/data': 'link:../telamonjs/packages/data',
          '@telamonjs/logger': 'link:../telamonjs/packages/logger',
        },
      },
    })

    unlink({ cwd: app })
    expect(readFileSync(file, 'utf8')).toBe(original)
  })

  it('monorepo: detects apps/web, puts the override in the workspace root and keeps its other overrides', () => {
    const repo = join(dir, 'mono')
    const web = join(repo, 'apps/web/package.json')
    const root = join(repo, 'package.json')
    writeFileSync(join(dir, 'pnpm-workspace.yaml'), '') // a stray workspace further up must not win
    mkdirSync(repo, { recursive: true })
    writeFileSync(join(repo, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n")
    write(root, { name: 'mono', pnpm: { overrides: { 'motion-dom': '~12.23.23' } } })
    write(web, { name: 'web', dependencies: { '@telamonjs/ui': '^1.0.1' } })
    commit(repo)
    const originals = [readFileSync(root, 'utf8'), readFileSync(web, 'utf8')]

    link({ cwd: repo }) // default checkout: ../telamonjs/packages/ui from the workspace root
    expect(read(web).dependencies['@telamonjs/ui']).toBe('file:../../../telamonjs/packages/ui')
    expect(read(web).dependenciesMeta).toEqual({ '@telamonjs/ui': { injected: true } })
    expect(read(root).pnpm.overrides).toEqual({
      'motion-dom': '~12.23.23',
      '@telamonjs/data': 'link:../telamonjs/packages/data',
      '@telamonjs/logger': 'link:../telamonjs/packages/logger',
    })

    // from inside apps/web (pnpm --filter … exec): same result
    unlink({ cwd: join(repo, 'apps/web') })
    expect([readFileSync(root, 'utf8'), readFileSync(web, 'utf8')]).toEqual(originals)
    rmSync(join(dir, 'pnpm-workspace.yaml'))
  })

  it('--package picks the file; a missing checkout or dependency fails without writing', () => {
    const app = join(dir, 'custom')
    const file = join(app, 'packages/admin/package.json')
    write(file, { dependencies: { '@telamonjs/ui': '^1.0.1' } })
    write(join(app, 'package.json'), { name: 'root' })
    expect(() => link({ cwd: app })).toThrow(/not a dependency/)
    expect(() => link({ cwd: app, package: 'packages/admin/package.json', ui: join(dir, 'nowhere') })).toThrow(/not found/)
    expect(() => link({ cwd: app, package: 'packages/nowhere' })).toThrow(/package.json not found/)
    expect(read(file).dependencies['@telamonjs/ui']).toBe('^1.0.1')
    // a checkout whose ui declares a workspace package that is not next to it
    const partial = join(dir, 'partial/packages/ui')
    write(join(partial, 'package.json'), { name: '@telamonjs/ui', dependencies: { '@telamonjs/data': 'workspace:^' } })
    expect(() => link({ cwd: app, package: 'packages/admin/package.json', ui: partial })).toThrow(/@telamonjs\/data not found/)
    expect(read(file).dependencies['@telamonjs/ui']).toBe('^1.0.1')
    link({ cwd: app, package: 'packages/admin/package.json', ui: join(checkout, 'packages/ui') })
    expect(read(file).dependencies['@telamonjs/ui']).toBe('file:../../../telamonjs/packages/ui')
  })
})

describe('telamonjs link / unlink in a multi-app workspace', () => {
  const snapshot = (files: string[]) => files.map(file => readFileSync(file, 'utf8'))

  it('pnpm: links every @telamonjs/* dependency of every package, and unlink restores the files byte-identical', () => {
    const repo = join(dir, 'pnpm-ws')
    mkdirSync(repo, { recursive: true })
    writeFileSync(
      join(repo, 'pnpm-workspace.yaml'),
      "packages:\n  - 'apps/*'\n  # libraries\n  - \"packages/*\"\n  - '!packages/ignored'\n\ncatalog:\n  react: ^19.0.0\n"
    )
    const root = join(repo, 'package.json')
    const web = join(repo, 'apps/web/package.json')
    const api = join(repo, 'apps/api/package.json')
    const jobs = join(repo, 'apps/jobs/package.json')
    const shared = join(repo, 'packages/shared/package.json')
    const ignored = join(repo, 'packages/ignored/package.json')
    write(root, { name: 'ws', devDependencies: { '@telamonjs/cli': '^1.2.0' }, pnpm: { overrides: { 'motion-dom': '~12.23.23' } } })
    write(web, { name: 'web', dependencies: { '@telamonjs/ui': '^1.0.1', next: '^16.0.0' } })
    write(api, { name: 'api', dependencies: { '@telamonjs/auth': '~1.1.0', '@telamonjs/queue': '1.3.0' } })
    write(jobs, { name: 'jobs', dependencies: { '@telamonjs/queue': '^1.3.0', '@telamonjs/logger': '^1.0.0' } })
    write(shared, { name: 'shared', dependencies: { '@telamonjs/ui': 'workspace:*' } }) // a workspace: dependency is left alone
    write(ignored, { name: 'ignored', dependencies: { '@telamonjs/logger': '^1.0.0' } })
    commit(repo)
    const files = [root, web, api, jobs, shared, ignored]
    const originals = snapshot(files)

    link({ cwd: join(repo, 'apps/api') })
    // packages with peers: injected file:; without: link:
    expect(read(root).devDependencies['@telamonjs/cli']).toBe('link:../telamonjs/packages/cli')
    expect(read(web).dependencies['@telamonjs/ui']).toBe('file:../../../telamonjs/packages/ui')
    expect(read(web).dependenciesMeta).toEqual({ '@telamonjs/ui': { injected: true } })
    expect(read(api).dependencies).toEqual({
      '@telamonjs/auth': 'file:../../../telamonjs/packages/auth',
      '@telamonjs/queue': 'file:../../../telamonjs/packages/queue',
    })
    expect(read(api).dependenciesMeta).toEqual({ '@telamonjs/auth': { injected: true }, '@telamonjs/queue': { injected: true } })
    // logger is an override target (queue and ui declare it workspace:^): same link: as the override
    expect(read(jobs).dependencies['@telamonjs/logger']).toBe('link:../../../telamonjs/packages/logger')
    expect(read(root).pnpm.overrides).toEqual({
      'motion-dom': '~12.23.23',
      '@telamonjs/data': 'link:../telamonjs/packages/data',
      '@telamonjs/logger': 'link:../telamonjs/packages/logger',
    })
    expect(snapshot([shared, ignored])).toEqual(originals.slice(4)) // workspace: dep, and a package the globs exclude

    const linked = snapshot(files)
    link({ cwd: repo })
    expect(snapshot(files)).toEqual(linked) // idempotent

    unlink({ cwd: repo })
    expect(snapshot(files)).toEqual(originals)
    unlink({ cwd: repo })
    expect(snapshot(files)).toEqual(originals)
  })

  it('pnpm: --package limits the edit to the named packages; overrides still go to the root', () => {
    const repo = join(dir, 'pnpm-ws')
    const root = join(repo, 'package.json')
    const web = join(repo, 'apps/web/package.json')
    const api = join(repo, 'apps/api/package.json')
    const originals = snapshot([root, web, api])

    link({ cwd: repo, package: ['apps/api'] })
    expect(read(api).dependencies['@telamonjs/queue']).toBe('file:../../../telamonjs/packages/queue')
    expect(readFileSync(web, 'utf8')).toBe(originals[1])
    expect(read(root).devDependencies['@telamonjs/cli']).toBe('^1.2.0')
    expect(read(root).pnpm.overrides['@telamonjs/logger']).toBe('link:../telamonjs/packages/logger')

    unlink({ cwd: repo, package: ['apps/api/package.json'] })
    expect(snapshot([root, web, api])).toEqual(originals)
  })

  it('npm workspaces: file: for every package, no injected, overrides in the root `overrides`', () => {
    const repo = join(dir, 'npm-ws')
    const root = join(repo, 'package.json')
    const api = join(repo, 'apps/api/package.json')
    const jobs = join(repo, 'apps/jobs/package.json')
    write(root, { name: 'ws', private: true, workspaces: ['apps/*'], devDependencies: { '@telamonjs/cli': '^1.2.0' } })
    write(api, { name: 'api', dependencies: { '@telamonjs/queue': '^1.3.0' }, devDependencies: { typescript: '^5.9.0' } })
    write(jobs, { name: 'jobs', dependencies: { '@telamonjs/queue': '^1.3.0' } })
    commit(repo)
    const originals = snapshot([root, api, jobs])

    link({ cwd: repo })
    expect(read(root).devDependencies['@telamonjs/cli']).toBe('file:../telamonjs/packages/cli')
    expect(read(api).dependencies['@telamonjs/queue']).toBe('file:../../../telamonjs/packages/queue')
    expect(read(jobs).dependencies['@telamonjs/queue']).toBe('file:../../../telamonjs/packages/queue')
    expect(read(api).dependenciesMeta).toBeUndefined()
    expect(read(root).overrides).toEqual({ '@telamonjs/logger': 'file:../telamonjs/packages/logger' })
    expect(read(root).pnpm).toBeUndefined()

    unlink({ cwd: join(repo, 'apps/jobs') })
    expect(snapshot([root, api, jobs])).toEqual(originals)
  })

  it('yarn workspaces ({ packages } form, yarn.lock): overrides in `resolutions`', () => {
    const repo = join(dir, 'yarn-ws')
    const root = join(repo, 'package.json')
    const api = join(repo, 'services/api/package.json')
    write(root, { name: 'ws', private: true, workspaces: { packages: ['services/**'] } })
    write(api, { name: 'api', dependencies: { '@telamonjs/queue': '^1.3.0' } })
    writeFileSync(join(repo, 'yarn.lock'), '')
    commit(repo)
    const originals = snapshot([root, api])

    link({ cwd: repo })
    expect(read(api).dependencies['@telamonjs/queue']).toBe('file:../../../telamonjs/packages/queue')
    expect(read(root).resolutions).toEqual({ '@telamonjs/logger': 'file:../telamonjs/packages/logger' })

    unlink({ cwd: repo })
    expect(snapshot([root, api])).toEqual(originals)
  })

  it('warns per package when the checkout is behind the pinned range, also when already linked', () => {
    const app = join(dir, 'behind')
    const file = join(app, 'package.json')
    write(file, { name: 'behind', dependencies: { '@telamonjs/ui': '^1.2.0', '@telamonjs/queue': '^1.0.0' } })
    writeFileSync(join(app, 'pnpm-workspace.yaml'), 'packages: []\n') // its own root, not the stray one above
    commit(app)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      link({ cwd: app, ui: join(checkout, 'packages/ui') })
      // queue's checkout has no version: nothing to compare
      expect(warn.mock.calls.map(c => String(c[0]))).toEqual([expect.stringContaining('local checkout ui@1.0.9 is behind the pinned ^1.2.0 — pull it')])
      warn.mockClear()
      // already linked: the pinned range is the one committed at HEAD
      link({ cwd: app, ui: join(checkout, 'packages/ui'), quiet: true })
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockClear()
      write(file, { name: 'behind', dependencies: { '@telamonjs/ui': '~1.0.9' } })
      link({ cwd: app, ui: join(checkout, 'packages/ui') })
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  it('--quiet relink: an already linked app is left as is and nothing is printed', () => {
    const app = join(dir, 'relink')
    const file = join(app, 'package.json')
    write(file, { name: 'relink', dependencies: { '@telamonjs/ui': '^1.0.1' } })
    writeFileSync(join(app, 'pnpm-workspace.yaml'), 'packages: []\n') // its own root, not the stray one above
    link({ cwd: app, ui: join(checkout, 'packages/ui') })
    const linked = readFileSync(file, 'utf8')
    const log = vi.mocked(console.log)
    log.mockClear()
    link({ cwd: app, ui: join(checkout, 'packages/ui'), quiet: true })
    expect(readFileSync(file, 'utf8')).toBe(linked)
    expect(log).not.toHaveBeenCalled()
  })

  it('a workspace with no @telamonjs/* dependency fails without writing', () => {
    const repo = join(dir, 'empty-ws')
    write(join(repo, 'package.json'), { name: 'ws', workspaces: ['apps/*'] })
    write(join(repo, 'apps/a/package.json'), { name: 'a', dependencies: { react: '^19.0.0' } })
    expect(() => link({ cwd: repo })).toThrow(/@telamonjs\/\* is not a dependency in package.json, apps\/a\/package.json/)
    expect(() => unlink({ cwd: repo })).toThrow(/not a dependency/)
  })
})

describe('monorepo template husky hooks', () => {
  const hooks = join(__dirname, '..', '..', 'templates', 'monorepo', 'root', '.husky')
  const repo = join(dir, 'hooks')
  const bin = join(dir, 'bin')
  const calls = join(dir, 'calls.log')
  const installed = join(repo, 'apps/web/node_modules/@telamonjs/ui')
  // stand-ins for the CLI and pnpm: record the call, pnpm exits with $PNPM_EXIT
  const shim = (name: string, exit: string) => {
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${calls}"\nexit ${exit}\n`)
    chmodSync(join(bin, name), 0o755)
  }
  const run = (hook: string, env: Record<string, string> = {}) => {
    rmSync(calls, { force: true })
    try {
      // husky runs every hook with `sh -e`
      execFileSync('sh', ['-e', join(hooks, hook)], { cwd: repo, stdio: 'pipe', env: { ...process.env, ...env, PATH: `${bin}:${process.env.PATH}` } })
      return 0
    } catch (error) {
      return (error as { status: number }).status
    }
  }
  const logged = () => (existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n') : [])
  const installAt = (target: string) => {
    mkdirSync(target, { recursive: true })
    rmSync(installed, { force: true })
    mkdirSync(join(installed, '..'), { recursive: true })
    symlinkSync(target, installed)
  }

  beforeAll(() => {
    shim('telamonjs', '0')
    shim('pnpm', '${PNPM_EXIT:-0}')
    write(join(repo, 'apps/web/package.json'), { dependencies: { '@telamonjs/ui': '^1.0.1' } })
  })

  it('pre-commit passes when nothing is linked (grep finding nothing must not abort under sh -e)', () => {
    write(join(repo, 'apps/web/package.json'), { dependencies: { '@telamonjs/ui': '^1.0.1' } })
    expect(run('pre-commit')).toBe(0)
    expect(logged()).toEqual([])
  })

  it('post-commit passes when the package is not installed', () => {
    rmSync(installed, { force: true })
    expect(run('post-commit')).toBe(0)
  })

  // pnpm installs every package as a symlink into its store
  it('post-commit does not relink a package installed from the registry', () => {
    installAt(join(repo, 'node_modules/.pnpm/@telamonjs+ui@1.0.1/node_modules/@telamonjs/ui'))
    expect(run('post-commit')).toBe(0)
    expect(logged()).toEqual([])
  })

  it('post-commit relinks when node_modules still holds the injected checkout', () => {
    installAt(join(repo, 'node_modules/.pnpm/@telamonjs+ui@file+..+telamonjs+packages+ui/node_modules/@telamonjs/ui'))
    expect(run('post-commit')).toBe(0)
    expect(logged()).toEqual(['telamonjs link --quiet'])
  })

  it('pre-commit unlinks a linked app and aborts when the lockfile update fails', () => {
    write(join(repo, 'apps/web/package.json'), { dependencies: { '@telamonjs/ui': 'file:../../../telamonjs/packages/ui' } })
    expect(run('pre-commit', { PNPM_EXIT: '1' })).toBe(1)
    expect(logged()).toEqual(['telamonjs unlink', 'pnpm install --lockfile-only --silent'])
  })

  it('pre-commit also unlinks when only another workspace package is linked', () => {
    write(join(repo, 'apps/web/package.json'), { dependencies: { '@telamonjs/ui': '^1.0.1' } })
    write(join(repo, 'apps/api/package.json'), { dependencies: { '@telamonjs/queue': 'file:../../../telamonjs/packages/queue' } })
    expect(run('pre-commit', { PNPM_EXIT: '1' })).toBe(1)
    expect(logged()).toEqual(['telamonjs unlink', 'pnpm install --lockfile-only --silent'])
    rmSync(join(repo, 'apps/api'), { recursive: true })
    expect(run('pre-commit')).toBe(0)
    expect(logged()).toEqual([])
  })
})
