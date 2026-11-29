/**
 * Line insertion into files that belong to the app (catalogs, menus,
 * `AppModule`, barrels): code is added, never rewritten.
 */

/**
 * Inserts `code` (whole lines) just before the `]` that closes the array
 * opened at `openIndex`, at that array's own nesting depth: a nested `[...]`
 * inside it is skipped. Returns null when the array never closes.
 */
export function insertBeforeArrayClose(content: string, openIndex: number, code: string): string | null {
  let depth = 0
  for (let i = openIndex; i < content.length; i++) {
    const char = content[i]
    if (char === '[') depth++
    else if (char === ']') {
      depth--
      if (depth === 0) {
        // `]` on a line of its own: the code takes the lines just above it
        const lineStart = content.lastIndexOf('\n', i - 1) + 1
        if (content.slice(lineStart, i).trim() === '') {
          return content.slice(0, lineStart) + code + '\n' + content.slice(lineStart)
        }
        return content.slice(0, i) + '\n' + code + '\n' + content.slice(i)
      }
    }
  }
  return null
}

export interface SortedLineOptions {
  /** The first line matching it opens the block (exclusive). Omitted: the block starts the file. */
  start?: RegExp
  /** The first line after `start` matching it closes the block (exclusive). Omitted: the block ends the file. */
  end?: RegExp
  /** An item line of the block; its first group is the sort key. Other lines (comments, blanks) are skipped. */
  item: RegExp
  /** The line to insert; it takes the indentation of the neighbouring item, so its own is ignored. */
  line: string
}

/**
 * `content` with `line` inserted at its alphabetical position among the
 * block's items (after the item that sorts just before it), so two branches
 * adding different keys touch different lines and merge cleanly. An existing
 * key leaves `content` unchanged (idempotent); a missing `start`/`end` line
 * returns null, for the caller to warn with what to add by hand.
 *
 * In an empty block the line is indented one level (2 spaces) deeper than
 * the `end` line. Items are compared by code unit, the same on every machine.
 */
// ponytail: one-line items only; a multi-line item (an object literal) needs a bracket-aware scan like insertBeforeArrayClose
export function insertSorted(content: string, { start, end, item, line }: SortedLineOptions): string | null {
  const text = line.trim()
  const key = text.match(item)?.[1]
  if (key === undefined) throw new Error(`insertSorted: "${text}" does not match the item pattern ${item}`)

  const lines = content.split('\n')
  let from = 0
  if (start) {
    const at = lines.findIndex((l) => start.test(l))
    if (at === -1) return null
    from = at + 1
  }
  // Without an end anchor, the block stops before the file's final newline
  let to = lines.at(-1) === '' ? lines.length - 1 : lines.length
  if (end) {
    const at = lines.findIndex((l, i) => i >= from && end.test(l))
    if (at === -1) return null
    to = at
  }

  const items: Array<{ index: number; key: string }> = []
  for (let i = from; i < to; i++) {
    const found = lines[i].match(item)?.[1]
    if (found !== undefined) items.push({ index: i, key: found })
  }
  if (items.some((it) => it.key === key)) return content

  const indent = (l: string) => l.match(/^\s*/)?.[0] ?? ''
  const next = items.findIndex((it) => it.key > key)
  let at: number
  let pad: string
  if (next > 0 || (next === -1 && items.length)) {
    const prev = items[next === -1 ? items.length - 1 : next - 1]
    at = prev.index + 1
    pad = indent(lines[prev.index])
  } else if (next === 0) {
    at = items[0].index
    pad = indent(lines[at])
  } else {
    at = to
    pad = end ? `${indent(lines[to])}  ` : ''
  }
  lines.splice(at, 0, pad + text)
  return lines.join('\n')
}
