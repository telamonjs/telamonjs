/**
 * `telamonjs generate module [name...]`: loads the definitions, plans every
 * layer of each module in memory, then applies the plan all or nothing.
 */
import { execSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import chalk from 'chalk'
import { detectLayout, isMysql } from '../../_shared/layout.js'
import { readIfExists } from '../../_shared/plan.js'
import { planApi, planSpec, specsOf } from './api/index.js'
import { planDomain, planDomainExport } from './domain.js'
import { GenerationPlan, runPlan, type RunOptions, type RunResult } from './engine.js'
import { createFormatter } from './format.js'
import { leftovers } from './leftovers.js'
import { loadModules, type NormalizedModule } from './load.js'
import { planWeb } from './web/index.js'

export interface GenerateModuleOptions extends RunOptions {
  /** App root (default: the current directory). */
  cwd?: string
}

export class GenerateModuleError extends Error {}

/** Generates (or checks) `names`, every module when empty. */
export async function generateModule(names: string[], options: GenerateModuleOptions = {}): Promise<RunResult> {
  const root = options.cwd ?? process.cwd()
  const layout = detectLayout(root)
  if (layout.kind !== 'monorepo') {
    throw new GenerateModuleError('generate module supports the monorepo layout (apps/api + packages/shared) for now; the single-app target comes later.')
  }
  const { config, modules } = await loadModules(root)
  if (!modules.length) throw new GenerateModuleError('No module definitions found (telamonjs/modules/*.ts, or modulesDir in telamonjs.config.ts).')
  const unknown = names.filter((n) => !modules.some((m) => m.name === n))
  if (unknown.length) {
    throw new GenerateModuleError(`Unknown module ${unknown.join(', ')}. Definitions: ${modules.map((m) => m.name).join(', ')}.`)
  }

  const sharedPackage = sharedPackageName(root)

  const plan = new GenerationPlan(root)
  const format = await createFormatter(root)
  const { preset } = config
  const selected = modules.filter((m) => !names.length || names.includes(m.name))
  const unsupported = isMysql(layout.prismaDir) ? selected.flatMap(notOnMysql) : []
  if (unsupported.length) throw new GenerateModuleError(`Prisma does not have this on MySQL (nothing was written):\n${unsupported.map((u) => `  - ${u}`).join('\n')}`)
  planDomainExport(plan, root)
  for (const mod of selected) {
    await planDomain(plan, mod, { root, format, preset })
    await planApi(plan, mod, { root, layout, format, preset, sharedPackage, modules })
    await planWeb(plan, mod, { root, layout, modules, config, format, sharedPackage })
    for (const file of preset.files(mod)) {
      const path = resolve(root, file.path)
      const body = await format(path, file.content)
      if (file.owner === 'scaffold') plan.owned(path, body)
      else plan.generated(path, body, { source: mod.file })
    }
  }
  // a spec builds rows of its parents and children: generating one of them refreshes it too
  for (const mod of specsOf(selected, modules)) await planSpec(plan, mod, { root, layout, format, preset, sharedPackage, modules })
  plan.warnings.push(...leftovers(plan, layout, modules))
  const result = runPlan(plan, options)

  // after a run that wrote something: never --check / --dry-run / --diff, a refused run or a no-op
  const wrote = !options.check && !options.dryRun && !options.diff && result.exitCode === 0 && result.created.length + result.modified.length > 0
  if (wrote) {
    const run = (command: string) => void execSync(command, { cwd: root, stdio: 'inherit' })
    for (const p of preset.after) {
      await p.afterGenerate?.({ root, modules: selected.map((m) => m.name), created: result.created, modified: result.modified, run })
    }
  }
  return result
}

/** What a definition asks for that Prisma refuses in a MySQL schema. */
function notOnMysql(mod: NormalizedModule): string[] {
  return [
    ...mod.fields.flatMap((f) => (f.type === 'enum' && f.multiple ? [`${mod.name}.${f.name}: multiple (a list column); use a json field or a child module`] : [])),
    ...mod.server.fields.flatMap((f) => (f.type.includes('[]') ? [`${mod.name}.${f.name}: ${f.type} (a list column) in server.fields`] : [])),
    ...(mod.unique.some((u) => u.where) ? [`${mod.name}: unique.where (a partial unique); check it in the owned service`] : []),
  ]
}

/** The `name` of packages/shared/package.json: the apps import `<name>/domain/<module>`. */
function sharedPackageName(root: string): string {
  let name: unknown
  try {
    name = (JSON.parse(readIfExists(join(root, 'packages/shared/package.json')) ?? '{}') as { name?: unknown }).name
  } catch {
    name = undefined
  }
  if (typeof name !== 'string' || !name) {
    throw new GenerateModuleError('packages/shared/package.json needs a "name": the apps import the domain files as <name>/domain/<module>.')
  }
  return name
}

/** Prints a result for humans, like `add admin`. */
export function printGenerateModuleResult(result: RunResult, options: RunOptions): void {
  const preview = options.dryRun || options.diff || options.check
  const list = (label: string, paths: string[], color: (text: string) => string) => {
    for (const path of paths) console.log(`  ${color(label)} ${path}`)
  }
  const mode = options.check ? ' — check, nothing written' : preview ? ' — dry run, nothing written' : ''
  console.log(chalk.cyan(`\ntelamonjs generate module${mode}\n`))
  if (result.diff) console.log(result.diff)
  if (!result.created.length && !result.modified.length && !result.refused.length) console.log(chalk.green('  Up to date: nothing to change.'))
  list(preview ? 'would create' : 'created ', result.created, chalk.green)
  list(preview ? 'would modify' : 'modified', result.modified, chalk.yellow)
  list('kept    ', result.kept, chalk.gray)
  for (const r of result.refused) {
    console.log(`  ${chalk.red('refused ')} ${r.path} (${r.reason === 'edited' ? 'edited by hand' : 'not generated'})`)
  }
  if (result.refused.length && !options.force) {
    console.log(chalk.red('\n  Nothing was written. Move hand edits to the owned files (or the definition), or pass --force to overwrite.'))
  }
  for (const warning of result.warnings) console.log(chalk.yellow(`\n  ⚠ ${warning}`))
  console.log('')
}
