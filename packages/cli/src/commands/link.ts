import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import chalk from 'chalk'

// Link mode: point an app's @telamonjs/* dependencies at a local TelamonJS
// checkout, the recipe documented in troubleshooting.mdx ("Consuming the
// packages via link:"): an injected `file:` dependency per package with peers
// (ui, auth, permissions, queue), a `link:` for the others, plus an
// override for each package a linked one declares as `workspace:^` (logger,
// data), which only resolves through one. In a workspace (pnpm-workspace.yaml,
// or `workspaces` in the root package.json) every package is edited. `unlink`
// goes back to the committed (else published) specifiers.

const UI = '@telamonjs/ui'
const SCOPE = '@telamonjs/'
const DEFAULT_UI = '../telamonjs/packages/ui'
const SECTIONS = ['dependencies', 'devDependencies'] as const

type Section = (typeof SECTIONS)[number]
type Manager = 'pnpm' | 'npm' | 'yarn'

interface PackageJson {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  dependenciesMeta?: Record<string, unknown>
  workspaces?: string[] | { packages?: string[] }
  pnpm?: { overrides?: Record<string, string>; [key: string]: unknown }
  overrides?: Record<string, unknown>
  resolutions?: Record<string, unknown>
  [key: string]: unknown
}

export interface LinkOptions {
  /** The checkout's packages/ui (default: $TELAMONJS_UI, else ../telamonjs/packages/ui from the workspace root) */
  ui?: string
  /**
   * Limit the edit to these packages: directories or package.json paths
   * (default: every package of the workspace; outside one, apps/web/package.json, else package.json)
   */
  package?: string | string[]
  cwd?: string
  /** Print only warnings and errors (for hooks that relink after each commit) */
  quiet?: boolean
}

interface Workspace {
  /** The package.json files to edit */
  files: string[]
  /** Where the overrides go: the workspace root's package.json, or the app's own */
  rootFile: string
  manager: Manager
}

interface ScopedDependency {
  file: string
  section: Section
  name: string
  spec: string
}

const isLocal = (range: unknown): boolean => typeof range === 'string' && /^(file|link):/.test(range)

const readJson = (file: string): PackageJson => JSON.parse(readFileSync(file, 'utf8')) as PackageJson

const relPath = (from: string, to: string): string => {
  const path = relative(from, to)
  return path.startsWith('.') ? path : `./${path}`
}

/** Writes `file` only when `change` modified it, so an unchanged file keeps its formatting. */
function edit(file: string, change: (pkg: PackageJson) => void): void {
  const before = readFileSync(file, 'utf8')
  const pkg = JSON.parse(before) as PackageJson
  change(pkg)
  const after = JSON.stringify(pkg, null, 2) + '\n'
  if (after !== JSON.stringify(JSON.parse(before), null, 2) + '\n') writeFileSync(file, after)
}

/** The `packages:` globs of a pnpm-workspace.yaml (block or flow list). */
function pnpmPatterns(yaml: string): string[] {
  const unquote = (item: string) => item.trim().replace(/^(['"])(.*)\1$/, '$2')
  const flow = /^packages:\s*\[([^\]]*)\]/m.exec(yaml)
  if (flow) return flow[1].split(',').map(unquote).filter(Boolean)
  const lines = yaml.split(/\r?\n/)
  const start = lines.findIndex(line => /^packages:\s*(#.*)?$/.test(line))
  if (start < 0) return []
  const patterns: string[] = []
  for (const line of lines.slice(start + 1)) {
    if (/^\s*(#.*)?$/.test(line)) continue
    const item = /^\s+-\s*(.+?)\s*$/.exec(line)
    if (!item) break
    patterns.push(unquote(item[1]))
  }
  return patterns
}

const subdirs = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.'))
        .map(entry => join(dir, entry.name))
    : []

const descendants = (dir: string): string[] => subdirs(dir).flatMap(child => [child, ...descendants(child)])

// ponytail: segment globs only (`*`, `**`, literals, `!` negation), which is
// what workspace files use; braces and character classes are not expanded.
function expand(root: string, pattern: string): string[] {
  let dirs = [root]
  for (const segment of pattern.split('/').filter(part => part && part !== '.')) {
    if (segment === '**') {
      dirs = dirs.flatMap(dir => [dir, ...descendants(dir)])
    } else if (segment.includes('*')) {
      const source = segment.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
      const matcher = new RegExp(`^${source}$`)
      dirs = dirs.flatMap(subdirs).filter(dir => matcher.test(basename(dir)))
    } else {
      dirs = dirs.map(dir => join(dir, segment))
    }
  }
  return dirs
}

/** The workspace's package.json files: the root, then every package its globs match. */
function workspaceFiles(root: string, patterns: string[]): string[] {
  const glob = (negated: boolean) =>
    new Set(patterns.filter(p => p.startsWith('!') === negated).flatMap(p => expand(root, p.replace(/^!/, ''))))
  const excluded = glob(true)
  const dirs = [...glob(false)].filter(dir => dir !== root && !excluded.has(dir)).sort()
  return [root, ...dirs].map(dir => join(dir, 'package.json')).filter(file => existsSync(file))
}

/** The nearest workspace root at or above `cwd`, as the package manager finds it. */
function findWorkspace(cwd: string): { dir: string; manager: Manager; patterns: string[] } | undefined {
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    const yaml = join(dir, 'pnpm-workspace.yaml')
    if (existsSync(yaml)) return { dir, manager: 'pnpm', patterns: pnpmPatterns(readFileSync(yaml, 'utf8')) }
    const manifest = join(dir, 'package.json')
    const workspaces = existsSync(manifest) ? readJson(manifest).workspaces : undefined
    const patterns = Array.isArray(workspaces) ? workspaces : workspaces?.packages
    if (patterns) return { dir, manager: existsSync(join(dir, 'yarn.lock')) ? 'yarn' : 'npm', patterns }
    if (dirname(dir) === dir) return undefined
  }
}

/**
 * The package.json files to edit and the root that takes the overrides: every
 * workspace package (or the ones `--package` names), else the single app's
 * apps/web/package.json or package.json, which is then its own root.
 */
function locate(cwd: string, pkgOption?: string | string[]): Workspace {
  const workspace = findWorkspace(cwd)
  const picked = (typeof pkgOption === 'string' ? [pkgOption] : (pkgOption ?? [])).map(path => {
    const target = resolve(cwd, path)
    return basename(target) === 'package.json' ? target : join(target, 'package.json')
  })
  const single = existsSync(join(cwd, 'apps/web/package.json')) ? 'apps/web/package.json' : 'package.json'
  const files = picked.length
    ? picked
    : workspace
      ? workspaceFiles(workspace.dir, workspace.patterns)
      : [resolve(cwd, single)]
  for (const file of files) if (!existsSync(file)) throw new Error(`package.json not found: ${file}`)
  return {
    files,
    rootFile: workspace ? join(workspace.dir, 'package.json') : files[0],
    manager: workspace?.manager ?? 'pnpm',
  }
}

/** Every @telamonjs/* dependency of the files, except workspace: ones (packages of the same repo). */
function scoped({ files }: Workspace, cwd: string): ScopedDependency[] {
  const found = files.flatMap(file => {
    const pkg = readJson(file)
    return SECTIONS.flatMap(section =>
      Object.entries(pkg[section] ?? {})
        .filter(([name, spec]) => name.startsWith(SCOPE) && !spec.startsWith('workspace:'))
        .map(([name, spec]) => ({ file, section, name, spec }))
    )
  })
  if (!found.length) {
    const where = files.map(file => relative(cwd, file) || file).join(', ')
    throw new Error(`@telamonjs/* is not a dependency in ${where} (pass --package <dir>)`)
  }
  return found
}

/** The non-local specifier committed at HEAD, if any. */
function committedRange(file: string, section: Section, name: string): string | undefined {
  try {
    const committed = (
      JSON.parse(
        execFileSync('git', ['show', `HEAD:./${basename(file)}`], {
          cwd: dirname(file),
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        })
      ) as PackageJson
    )[section]?.[name]
    if (committed && !isLocal(committed)) return committed
  } catch {
    // not a git repository, no commit yet, or the file is new
  }
  return undefined
}

// The specifier to go back to: the one committed at HEAD, else the latest
// published version. Never the checkout's own version, which may not be on npm yet.
const publishedRange = (file: string, section: Section, name: string): string =>
  committedRange(file, section, name) ?? '^' + execFileSync('npm', ['view', name, 'version'], { encoding: 'utf8' }).trim()

const triple = (version: string): number[] | undefined => /(\d+)\.(\d+)\.(\d+)/.exec(version)?.slice(1).map(Number)

// ponytail: compares against the range's first x.y.z (the lower bound of ^, ~,
// >= and exact ranges); `||` ranges and prerelease tags are not parsed.
function isBehind(version: unknown, range: string | undefined): boolean {
  const local = typeof version === 'string' ? triple(version) : undefined
  const pinned = range ? triple(range) : undefined
  if (!local || !pinned) return false
  const i = local.findIndex((n, index) => n !== pinned[index])
  return i >= 0 && local[i] < pinned[i]
}

const nextStep = (manager: Manager) => console.log(chalk.cyan(`Next: ${manager} install`))

export function link({ ui, package: pkgOption, cwd = process.cwd(), quiet = false }: LinkOptions = {}): void {
  const log = quiet ? () => {} : console.log
  const workspace = locate(cwd, pkgOption)
  const { files, rootFile, manager } = workspace
  const dependencies = scoped(workspace, cwd)
  const uiDir = ui ? resolve(cwd, ui) : resolve(dirname(rootFile), process.env.TELAMONJS_UI ?? DEFAULT_UI)
  const dirOf = (name: string) => join(uiDir, '..', name.slice(SCOPE.length))
  const check = (dir: string, name: string) => {
    const manifest = join(dir, 'package.json')
    if (!existsSync(manifest) || readJson(manifest).name !== name) {
      throw new Error(`${name} not found at ${dir} (pass --ui <checkout>/packages/ui)`)
    }
  }
  check(uiDir, UI)
  const linked = [...new Set(dependencies.map(dep => dep.name))]
  for (const name of linked) check(dirOf(name), name)
  // each workspace:^ dependency of a linked package (transitively) is its
  // sibling in packages/, and only resolves through an override
  const overridden = new Set<string>()
  for (const queue = [...linked]; queue.length; ) {
    const deps = readJson(join(dirOf(queue.pop() as string), 'package.json')).dependencies ?? {}
    for (const [name, range] of Object.entries(deps)) {
      if (!name.startsWith(SCOPE) || !range.startsWith('workspace:') || overridden.has(name)) continue
      check(dirOf(name), name)
      overridden.add(name)
      queue.push(name)
    }
  }

  // a checkout older than what the app pins (already linked: the range committed at HEAD)
  const warned = new Set<string>()
  for (const dep of dependencies) {
    const range = isLocal(dep.spec) ? committedRange(dep.file, dep.section, dep.name) : dep.spec
    const { version } = readJson(join(dirOf(dep.name), 'package.json'))
    const message = `local checkout ${dep.name.slice(SCOPE.length)}@${String(version)} is behind the pinned ${range} — pull it`
    if (!warned.has(message) && isBehind(version, range)) {
      warned.add(message)
      console.warn(chalk.yellow(message))
    }
  }

  // pnpm: an injected file: for a package with peers (the copy resolves the
  // app's react, next, @nestjs/*), else a live link: (also what an override
  // points at). npm and yarn know neither injected nor link:, so file:
  const pnpm = manager === 'pnpm'
  const hasPeers = (name: string) =>
    Object.keys(readJson(join(dirOf(name), 'package.json')).peerDependencies ?? {}).length > 0
  for (const file of files) {
    edit(file, pkg => {
      for (const dep of dependencies.filter(dep => dep.file === file)) {
        const injected = pnpm && !overridden.has(dep.name) && hasPeers(dep.name)
        const to = `${!pnpm || injected ? 'file' : 'link'}:${relPath(dirname(file), dirOf(dep.name))}`
        ;(pkg[dep.section] as Record<string, string>)[dep.name] = to
        if (injected) pkg.dependenciesMeta = { ...pkg.dependenciesMeta, [dep.name]: { injected: true } }
        const where = files.length > 1 ? ` (${relative(dirname(rootFile), file)})` : ''
        if (dep.spec !== to) log(`${dep.name}: ${dep.spec} -> ${to}${where}`)
      }
    })
  }
  if (overridden.size) {
    edit(rootFile, pkg => {
      const protocol = pnpm ? 'link' : 'file'
      const links = Object.fromEntries(
        [...overridden].sort().map(name => [name, `${protocol}:${relPath(dirname(rootFile), dirOf(name))}`])
      )
      if (pnpm) pkg.pnpm = { ...pkg.pnpm, overrides: { ...pkg.pnpm?.overrides, ...links } }
      else if (manager === 'yarn') pkg.resolutions = { ...pkg.resolutions, ...links }
      else pkg.overrides = { ...pkg.overrides, ...links }
    })
  }
  if (!quiet) nextStep(manager)
}

export function unlink({ package: pkgOption, cwd = process.cwd() }: Omit<LinkOptions, 'ui'> = {}): void {
  const workspace = locate(cwd, pkgOption)
  const { files, rootFile, manager } = workspace
  scoped(workspace, cwd)
  for (const file of files) {
    edit(file, pkg => {
      for (const section of SECTIONS) {
        const deps = pkg[section] ?? {}
        for (const [name, spec] of Object.entries(deps)) {
          if (!name.startsWith(SCOPE) || !isLocal(spec)) continue
          deps[name] = publishedRange(file, section, name)
          console.log(`${name}: ${spec} -> ${deps[name]}`)
        }
      }
      if (pkg.dependenciesMeta) {
        for (const name of Object.keys(pkg.dependenciesMeta)) if (name.startsWith(SCOPE)) delete pkg.dependenciesMeta[name]
        if (!Object.keys(pkg.dependenciesMeta).length) delete pkg.dependenciesMeta
      }
    })
  }
  edit(rootFile, pkg => {
    // drops the local @telamonjs/* entries of a map; true when that emptied it
    const prune = (map: Record<string, unknown> | undefined): boolean => {
      const local = Object.keys(map ?? {}).filter(name => name.startsWith(SCOPE) && isLocal(map?.[name]))
      for (const name of local) delete map?.[name]
      return local.length > 0 && !Object.keys(map ?? {}).length
    }
    if (pkg.pnpm && prune(pkg.pnpm.overrides)) {
      delete pkg.pnpm.overrides
      if (!Object.keys(pkg.pnpm).length) delete pkg.pnpm
    }
    if (prune(pkg.overrides)) delete pkg.overrides
    if (prune(pkg.resolutions)) delete pkg.resolutions
  })
  nextStep(manager)
}

function report(run: () => void): void {
  try {
    run()
  } catch (error) {
    console.error(chalk.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }
}

export const runLink = (options: LinkOptions): void => report(() => link(options))
export const runUnlink = (options: Omit<LinkOptions, 'ui'>): void => report(() => unlink(options))
