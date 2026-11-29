/**
 * An in-memory write plan: every check runs against it first, and nothing
 * reaches the disk until `apply()`, so a refused run writes nothing.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative } from 'node:path'

export function readIfExists(path: string): string | undefined {
  return existsSync(path) ? readFileSync(path, 'utf-8') : undefined
}

/** Pending writes: the content each touched file will have. */
export class Plan {
  readonly files = new Map<string, string>()
  readonly kept: string[] = []
  readonly warnings: string[] = []

  constructor(readonly root: string) {}

  read(path: string): string | undefined {
    return this.files.get(path) ?? readIfExists(path)
  }

  /** Records `content` for `path` unless the file already has exactly that. */
  write(path: string, content: string): void {
    if (this.read(path) !== content) this.files.set(path, content)
  }

  /** A new file; an existing one is kept as it is. */
  create(path: string, content: string): void {
    if (this.read(path) === undefined) this.files.set(path, content)
    else this.kept.push(relative(this.root, path))
  }

  /** Touched paths, split by whether they exist on disk yet. */
  split(): { created: string[]; modified: string[] } {
    const paths = [...this.files.keys()]
    const rel = (list: string[]) => list.map((path) => relative(this.root, path)).sort()
    return {
      created: rel(paths.filter((path) => !existsSync(path))),
      modified: rel(paths.filter((path) => existsSync(path))),
    }
  }

  /**
   * Applies `edits` (exact find → replace pairs) to `path`, all or nothing,
   * unless it already contains `marker`. A missing or ambiguous anchor (an
   * edited file) leaves it untouched with a warning saying what to add.
   */
  patch(path: string, marker: string, edits: Array<[string, string]>, manual: string): void {
    const text = this.read(path)
    if (text === undefined || text.includes(marker)) return
    let next = text
    for (const [find, replace] of edits) {
      if (next.split(find).length !== 2) {
        this.warnings.push(`${relative(this.root, path)} was changed since it was generated: ${manual}`)
        return
      }
      next = next.replace(find, () => replace)
    }
    this.write(path, next)
  }

  /** Writes every pending file, creating its folder. */
  apply(): void {
    for (const [path, content] of this.files) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, content, 'utf-8')
    }
  }
}
