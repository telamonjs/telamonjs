import { useId } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from '../hooks/use-debounce'
import { isOpenableUrl } from '../utils/openable-url'
import { LIB_QUERY_META } from '../utils/query-meta'
import type { CommandPaletteItem, CommandPaletteProps } from './CommandPalette'

/** What the server found for the text written now. */
export interface PaletteResults {
  items: CommandPaletteItem[]
  /** Nothing while there is no search to do, or once its answer is here */
  status?: 'searching' | 'failed'
}

/** Runs `CommandPalette`'s `search`. Needs a QueryClient and Next's router, so only a palette with `search` calls it. */
export function usePaletteSearch(
  { load, minLength = 2 }: NonNullable<CommandPaletteProps['search']>,
  query: string,
  /** The palette has its own `onSelect`: navigation is the app's, as for its other items */
  appNavigates: boolean
): PaletteResults {
  const router = useRouter()
  const id = useId()
  const term = query.trim()
  const settled = useDebounce(term, 250) === term
  const enough = term.length >= minLength
  const { data, isError, isPaused } = useQuery({
    // Keyed by what is written now, so the answer to anything else is never shown;
    // a key left behind has no observer, and React Query aborts its request.
    queryKey: ['telamonjs-command-palette', id, term],
    queryFn: ({ signal }) => load(term, signal),
    enabled: enough && settled,
    staleTime: 30_000,
    placeholderData: undefined,
    refetchOnWindowFocus: false,
    retry: false,
    meta: LIB_QUERY_META,
  })

  if (!enough) return { items: [] }
  if (!data) return { items: [], status: isError || isPaused ? 'failed' : 'searching' }
  return {
    items: data.map(item => {
      const href = item.href && isOpenableUrl(item.href) ? item.href : undefined
      const navigate = href && !item.onSelect && !appNavigates
      return { ...item, href, ...(navigate && { onSelect: () => router.push(href) }) }
    }),
  }
}
