'use client'

import { Fragment } from 'react'
import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { cn } from '../../../utils'
import { highlightMatches } from './utils'
import { useTelamonjsT, useText } from '../../../i18n/use-t'
import type { I18nText } from '../../../i18n/msg'

export interface HelpSearchResult {
  kind: 'guide' | 'dialog' | 'faq'
  title: string
  /** Where it lives, e.g. "Orders · New order dialog". */
  where?: string
  snippet?: string
  href: string
}

export interface HelpSearchResultsProps {
  query: string
  results: HelpSearchResult[]
  /** Scope pills, e.g. All / This area / This screen. */
  scopes?: Array<{ value: string; label: I18nText }>
  scope?: string
  onScopeChange?: (scope: string) => void
  className?: string
}

const KIND = {
  guide: 'bg-primary/10 text-primary',
  dialog: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-100',
  faq: 'bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-100',
} as const

/** Search results for the help (the app searches; this renders): count, scopes, cards, empty state. */
export function HelpSearchResults({ query, results, scopes, scope, onScopeChange, className }: HelpSearchResultsProps) {
  const t = useTelamonjsT()
  const text = useText()
  const kindLabel = {
    guide: t('business.help.kindGuide'),
    dialog: t('business.help.kindDialog'),
    faq: t('business.help.kindFaq'),
  }
  return (
    <div className={cn('space-y-3', className)}>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p role='status' className='text-xs font-medium text-muted-foreground'>
          {t('business.help.results', { count: results.length })}
        </p>
        {scopes && scopes.length > 0 && (
          <div role='radiogroup' aria-label={t('business.help.scopes')} className='flex flex-wrap gap-1.5'>
            {scopes.map(s => {
              const on = s.value === scope
              return (
                <button
                  data-testid={`help-scope-${s.value}`}
                  key={s.value}
                  type='button'
                  role='radio'
                  aria-checked={on}
                  onClick={() => onScopeChange?.(s.value)}
                  className={cn(
                    'h-7 rounded-full border px-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on
                      ? 'border-primary/40 bg-primary/10 font-semibold text-primary'
                      : 'border-border font-medium text-muted-foreground hover:text-foreground'
                  )}
                >
                  {text(s.label)}
                </button>
              )
            })}
          </div>
        )}
      </div>
      {results.length === 0 ? (
        <div className='flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground'>
          <SearchX aria-hidden='true' className='h-5 w-5' />
          {t('business.help.noResultsFor', { query })}
        </div>
      ) : (
        <ul className='space-y-2'>
          {results.map((r, i) => (
            <li key={`${r.href}-${i}`}>
              <Link
                href={r.href}
                data-kind={r.kind}
                className='block space-y-1 rounded-lg border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              >
                <div className='flex items-center gap-2'>
                  <span className={cn('rounded px-1.5 py-px text-[10px] font-semibold uppercase', KIND[r.kind])}>
                    {kindLabel[r.kind]}
                  </span>
                  <span className='min-w-0 truncate text-sm font-semibold text-foreground'>
                    {highlightMatches(r.title, query).map((p, k) => (
                      <Fragment key={k}>{p}</Fragment>
                    ))}
                  </span>
                </div>
                {r.where && <p className='truncate text-xs text-muted-foreground'>{r.where}</p>}
                {r.snippet && (
                  <p className='line-clamp-2 text-sm text-muted-foreground'>
                    {highlightMatches(r.snippet, query).map((p, k) => (
                      <Fragment key={k}>{p}</Fragment>
                    ))}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
