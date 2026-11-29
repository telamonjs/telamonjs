/**
 * Generate command - scaffolding tools
 */

import { Command } from 'commander'
import chalk from 'chalk'
import { generateCrud } from './crud.js'
import { GenerateModuleError, generateModule, printGenerateModuleResult } from './module/command.js'

export const generateCommand = new Command('generate')
  .alias('g')
  .description('Generate CRUD modules, pages, and components')

// CRUD subcommand
generateCommand
  .command('crud')
  .description('Generate a complete CRUD module')
  .argument('[name]', 'Module name (plural)')
  .option('-m, --model <model>', 'Prisma model name (singular)')
  .option('--no-prisma-schema', 'Skip Prisma schema detection')
  .option('-p, --path <path>', 'Module path (default: src/app/admin/[name])')
  .option('--no-update-menu', 'Skip menu update')
  .option('-f, --force', 'Overwrite this module\'s i18n messages block if it already exists')
  .action(async (name, options) => {
    await generateCrud({
      name,
      ...options,
    })
  })

generateCommand
  .command('module')
  .description(
    'Generate or regenerate modules from their definitions (telamonjs/modules/<name>.ts): Prisma model, API, permissions. Generated files are rewritten, owned files created once'
  )
  .argument('[name...]', 'Modules to generate (default: every definition)')
  .option('--dry-run', 'List what would change, write nothing')
  .option('--diff', 'Like --dry-run, and print a unified diff')
  .option('--check', 'CI: exit 1 when a generated file is stale or edited by hand, write nothing')
  .option('--force', 'Overwrite generated files edited by hand, and hand-written files in the way')
  .option('--cwd <dir>', 'App root (default: the current directory)')
  .action(async (names: string[], options: { dryRun?: boolean; diff?: boolean; check?: boolean; force?: boolean; cwd?: string }) => {
    try {
      const result = await generateModule(names, options)
      printGenerateModuleResult(result, options)
      process.exitCode = result.exitCode
    } catch (error) {
      if (!(error instanceof GenerateModuleError) && !(error instanceof Error && /\.(ts|mts|js|mjs): /.test(error.message))) throw error
      console.error(chalk.red(`\n${error.message}\n`))
      process.exitCode = 1
    }
  })

export { generateCrud }
