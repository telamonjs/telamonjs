import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { Command, Option } from 'commander'
import chalk from 'chalk'
import execa from 'execa'
import { formatWithPrettier } from '../generate/crud.js'
import { findAncestorDir } from '../generate/messages-writer.js'
import { DEFAULT_TRANSFORMS, TRANSFORMS, UI, type TransformName } from './transforms.js'

export { TRANSFORMS, DEFAULT_TRANSFORMS, DEPRECATED, type TransformName } from './transforms.js'

const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', 'build', 'out', 'coverage', '.turbo', '.git'])
const SOURCE = /\.(?:[cm]?tsx?|jsx?)$/

export interface MigrateReport {
  cwd: string
  dryRun: boolean
  transforms: TransformName[]
  /** Files scanned (source files that mention `@telamonjs/ui`). */
  files: number
  /** Per transform: changed files (relative to cwd) and the edit count. */
  changed: Record<string, { files: string[]; changes: number }>
  /** Files a human should check, with the reason. */
  manual: Array<{ file: string; reason: string }>
  /** Things to do by hand outside the source files (a dependency to add). */
  notes: string[]
  /** Prettier warning, when formatting the touched files failed. */
  prettier?: string
}

function sourceFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true, encoding: 'utf-8' }) as string[])
    .filter((rel) => SOURCE.test(rel) && !rel.endsWith('.d.ts') && !rel.split(sep).some((seg) => SKIP_DIRS.has(seg)))
    .map((rel) => join(dir, rel))
    .filter((f) => statSync(f).isFile())
    .sort()
}

const PRETTIER_CONFIGS = ['.prettierrc', '.prettierrc.json', '.prettierrc.js', '.prettierrc.cjs', '.prettierrc.mjs', '.prettierrc.yaml', '.prettierrc.yml', 'prettier.config.js', 'prettier.config.cjs', 'prettier.config.mjs']

/** The app formats with Prettier: a config file, or a `prettier` key in package.json, up the tree. */
function usesPrettier(dir: string): boolean {
  return !!findAncestorDir(dir, (d) => {
    if (PRETTIER_CONFIGS.some((f) => existsSync(join(d, f)))) return true
    try {
      return 'prettier' in (JSON.parse(readFileSync(join(d, 'package.json'), 'utf-8')) as object)
    } catch {
      return false
    }
  })
}

export function migrate(options: { cwd: string; dryRun?: boolean; transforms?: TransformName[] }): MigrateReport {
  const cwd = resolve(options.cwd)
  const transforms = options.transforms?.length ? options.transforms : DEFAULT_TRANSFORMS
  const report: MigrateReport = {
    cwd,
    dryRun: !!options.dryRun,
    transforms,
    files: 0,
    changed: Object.fromEntries(transforms.map((t) => [t, { files: [], changes: 0 }])),
    manual: [],
    notes: [],
  }
  const touched: Array<{ file: string; text: string }> = []
  for (const file of sourceFiles(cwd)) {
    const original = readFileSync(file, 'utf-8')
    if (!original.includes(UI)) continue
    report.files++
    const rel = relative(cwd, file)
    let text = original
    for (const name of transforms) {
      const result = TRANSFORMS[name](text, file)
      text = result.text
      if (result.changes) {
        report.changed[name].files.push(rel)
        report.changed[name].changes += result.changes
      }
      for (const reason of result.manual) report.manual.push({ file: rel, reason })
    }
    if (text !== original) touched.push({ file, text })
    if (IMPORTS_DATA.test(text) && !IMPORTS_DATA.test(original)) {
      const pkg = findAncestorDir(dirname(file), (d) => existsSync(join(d, 'package.json')))
      const note = `${pkg ? relative(cwd, join(pkg, 'package.json')) || 'package.json' : 'the app'}: add @telamonjs/data to the dependencies (client files now import createPaginatedResponse from it)`
      if (!dependsOnData(pkg) && !report.notes.includes(note)) report.notes.push(note)
    }
  }
  if (report.dryRun || !touched.length) return report
  // Prettier only re-formats files that were Prettier-clean before: a file the app keeps
  // unformatted gets the import edit alone, not a whole-file reformat.
  const clean = usesPrettier(cwd) ? prettierClean(touched.map((t) => t.file), cwd) : []
  for (const { file, text } of touched) writeFileSync(file, text)
  if (clean.length) report.prettier = formatWithPrettier(clean, cwd)
  return report
}

const IMPORTS_DATA = /from\s+['"]@telamonjs\/data['"]/

function dependsOnData(dir: string | undefined): boolean {
  if (!dir) return false
  try {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')) as Record<string, Record<string, string> | undefined>
    return !!(pkg.dependencies?.['@telamonjs/data'] ?? pkg.devDependencies?.['@telamonjs/data'])
  } catch {
    return false
  }
}

/** The files of `paths` that Prettier would leave as they are (none when Prettier is missing). */
function prettierClean(paths: string[], cwd: string): string[] {
  const res = execa.sync('npx', ['--no-install', 'prettier', '--list-different', ...paths], { cwd, reject: false })
  if (res.exitCode !== 0 && res.exitCode !== 1) return [] // 2 = Prettier error/missing
  const dirty = new Set(res.stdout.split('\n').filter(Boolean).map((p) => resolve(cwd, p.trim())))
  return paths.filter((p) => !dirty.has(p))
}

const LABEL: Record<TransformName, string> = {
  'subpath-imports': 'import(s) moved to a subpath',
  'query-params': 'queryFn param(s) retyped to ListQueryParams',
  'unwrap-asqueryfn': 'asQueryFn() call(s) unwrapped',
}

export function printReport(report: MigrateReport): void {
  console.log(chalk.bold(`telamonjs migrate${report.dryRun ? ' (dry run, nothing written)' : ''}`), chalk.dim(report.cwd))
  console.log(chalk.dim(`${report.files} file(s) import ${UI}\n`))
  for (const name of report.transforms) {
    const { files, changes } = report.changed[name]
    console.log(`${chalk.cyan(name.padEnd(17))} ${files.length} file(s), ${changes} ${LABEL[name]}`)
    for (const f of files) console.log(chalk.dim(`  ${f}`))
  }
  if (report.manual.length) {
    console.log(chalk.yellow(`\nManual review (${report.manual.length}):`))
    for (const m of report.manual) console.log(`  ${m.file} — ${m.reason}`)
  }
  for (const note of report.notes) console.log(chalk.yellow(`\nNote: ${note}`))
  if (report.prettier) console.log(chalk.yellow(`\n${report.prettier}`))
  const changed = Object.values(report.changed).some((c) => c.files.length)
  console.log()
  if (!changed) console.log(chalk.green('✔ Nothing to migrate'))
  else if (report.dryRun) console.log('Run again without --dry-run to write the changes.')
  else console.log(`Next: run the app's type-check and tests (${chalk.yellow('pnpm type-check && pnpm test')}).`)
  if (report.transforms.includes('unwrap-asqueryfn') && report.changed['unwrap-asqueryfn'].files.length) {
    console.log(
      chalk.yellow(
        'asQueryFn() was an unchecked cast: run the type-check now. A client that does not resolve PaginatedResponse<T> fails to compile without it — fix its type (or keep asQueryFn there).'
      )
    )
  }
}

export const migrateCommand = new Command('migrate')
  .description(`Rewrite an app's ${UI} imports: deprecated root names to their subpath, queryFn params to ListQueryParams`)
  .option('--dry-run', 'Report what would change without writing files')
  .option('--cwd <dir>', 'Directory to migrate (default: the current directory)')
  .addOption(
    new Option('--transform <name...>', `Transforms to run (default: ${DEFAULT_TRANSFORMS.join(', ')}; unwrap-asqueryfn is opt-in)`).choices(Object.keys(TRANSFORMS))
  )
  .action((options: { dryRun?: boolean; cwd?: string; transform?: TransformName[] }) => {
    const cwd = resolve(options.cwd ?? '.')
    if (!existsSync(cwd)) {
      console.error(chalk.red(`Directory not found: ${cwd}`))
      process.exit(2)
    }
    printReport(migrate({ cwd, dryRun: options.dryRun, transforms: options.transform }))
  })
