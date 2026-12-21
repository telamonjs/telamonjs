import type { ReactNode } from 'react'
import { fold } from '../../../utils/fold'

/**
 * The section whose top passed `offset` last, scrolling down: the one being
 * read. `tops` are the sections' offsets from the top of the scrolled content.
 */
export function pickActiveSection(
  tops: Array<{ id: string; top: number }>,
  scrollTop: number,
  offset = 24
): string | undefined {
  let active = tops[0]?.id
  // at the top the first section is the one being read, even when several start there
  if (scrollTop <= 0) return active
  for (const s of tops) if (s.top - offset <= scrollTop) active = s.id
  return active
}

/**
 * `text` split around every match of `query`, ignoring case and accents
 * ("acao" marks "Ação"). Matches come back as `<mark>`.
 */
export function highlightMatches(text: string, query: string): ReactNode[] {
  const q = fold(query.trim())
  if (!q) return [text]
  // fold each character on its own so a match maps back to the original text
  let folded = ''
  const at: number[] = []
  for (let i = 0; i < text.length; i++) {
    const f = fold(text[i]!)
    for (let k = 0; k < f.length; k++) at.push(i)
    folded += f
  }
  const parts: ReactNode[] = []
  let from = 0
  let idx = folded.indexOf(q)
  while (idx !== -1) {
    const start = at[idx]!
    const end = at[idx + q.length - 1]! + 1
    if (start > from) parts.push(text.slice(from, start))
    parts.push(
      <mark key={start} className='rounded-sm bg-yellow-200 px-0.5 text-inherit dark:bg-yellow-500/40'>
        {text.slice(start, end)}
      </mark>
    )
    from = end
    idx = folded.indexOf(q, idx + q.length)
  }
  if (from < text.length) parts.push(text.slice(from))
  return parts
}

