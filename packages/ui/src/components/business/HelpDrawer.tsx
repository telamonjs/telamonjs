'use client'

import { useId, type ReactNode } from 'react'
import Link from 'next/link'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import type { I18nText } from '../../i18n/msg'
import { useUrlSync } from '../../hooks/useUrlSync'
import { Button } from '../../ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs'

/** One help article, rendered as structured content (no markdown). */
export interface HelpArticle {
  id: string
  title: I18nText
  summary?: I18nText
  steps: Array<{ title: I18nText; body: ReactNode }>
  tips?: ReactNode[]
  related?: Array<{ title: I18nText; href: string }>
  /** The day the article was last reviewed (date-only, no time-zone shift). */
  checkedAt?: Date | string
}

export interface HelpDrawerProps {
  /** The articles for a key (the URL param's value: a screen, area or section of your app). */
  getArticles: (key: string) => readonly HelpArticle[]
  /** URL param that opens the drawer; its value is the key. Default: `'help'`. */
  param?: string
  /** A second tab after "On this screen" (a search, a contact form, a glossary). */
  extraTab?: { label: I18nText; content: ReactNode }
  /** Shows "Mark as read" on each article. */
  onRead?: (articleId: string) => void
  /** Drawer title. Default: "Help". */
  title?: I18nText
}

function Article({ article, onRead }: { article: HelpArticle; onRead?: (id: string) => void }) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const headingId = useId()
  const title = text(article.title) ?? article.id
  const reviewed = format.civilDate(article.checkedAt, 'medium')
  return (
    <article aria-labelledby={headingId} data-testid={`help-article-${article.id}`} className='space-y-3'>
      <h3 id={headingId} className='text-base font-semibold text-foreground'>
        {title}
      </h3>
      {article.summary && <p className='text-sm text-muted-foreground'>{text(article.summary)}</p>}
      {article.steps.length > 0 && (
        <ol className='list-decimal space-y-2 pl-5 text-sm'>
          {article.steps.map((step, i) => (
            <li key={i}>
              <p className='font-medium text-foreground'>{text(step.title)}</p>
              <div className='text-muted-foreground'>{step.body}</div>
            </li>
          ))}
        </ol>
      )}
      {article.tips && article.tips.length > 0 && (
        <section aria-labelledby={`${headingId}-tips`} className='space-y-1'>
          <h4 id={`${headingId}-tips`} className='text-sm font-medium text-foreground'>
            {t('business.help.tips')}
          </h4>
          <ul className='list-disc space-y-1 pl-5 text-sm text-muted-foreground'>
            {article.tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
      {article.related && article.related.length > 0 && (
        <section aria-labelledby={`${headingId}-related`} className='space-y-1'>
          <h4 id={`${headingId}-related`} className='text-sm font-medium text-foreground'>
            {t('business.help.related')}
          </h4>
          <ul className='space-y-1 text-sm'>
            {article.related.map(r => (
              <li key={r.href}>
                <Link href={r.href} className='text-primary underline-offset-4 hover:underline'>
                  {text(r.title)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(reviewed || onRead) && (
        <div className='flex items-center justify-between gap-2 text-xs text-muted-foreground'>
          <span>{reviewed && t('business.help.reviewed', { date: reviewed })}</span>
          {onRead && (
            <Button
              type='button'
              variant='outline'
              size='sm'
              aria-label={t('business.help.markReadItem', { item: title })}
              onClick={() => onRead(article.id)}
            >
              {t('business.help.markRead')}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

/**
 * Help in a right-side drawer, opened by a URL param (`?help=<key>`): the app's articles for that
 * key under "On this screen", and an optional second tab. Closing removes the param. Open it from
 * a button in `AdminShell` `headerActions` (see `useActiveNavigation()` for the current area).
 */
export function HelpDrawer({ getArticles, param = 'help', extraTab, onRead, title }: HelpDrawerProps) {
  const t = useTelamonjsT()
  const text = useText()
  const { getParam, setParam } = useUrlSync()
  const key = getParam(param)
  const articles = key ? getArticles(key) : []

  const onScreen =
    articles.length > 0 ? (
      <div className='space-y-8'>
        {articles.map(a => (
          <Article key={a.id} article={a} onRead={onRead} />
        ))}
      </div>
    ) : (
      <p className='text-sm text-muted-foreground'>{t('business.help.empty')}</p>
    )

  return (
    <Sheet open={!!key} onOpenChange={open => !open && setParam(param, null, { replace: true })}>
      <SheetContent side='right' className='flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md'>
        <SheetHeader>
          <SheetTitle>{text(title) ?? t('business.help.title')}</SheetTitle>
          <SheetDescription>{t('business.help.description')}</SheetDescription>
        </SheetHeader>
        {extraTab ? (
          <Tabs defaultValue='screen'>
            <TabsList>
              <TabsTrigger value='screen'>{t('business.help.onThisScreen')}</TabsTrigger>
              <TabsTrigger value='extra'>{text(extraTab.label)}</TabsTrigger>
            </TabsList>
            <TabsContent value='screen' className='pt-4'>
              {onScreen}
            </TabsContent>
            <TabsContent value='extra' className='pt-4'>
              {extraTab.content}
            </TabsContent>
          </Tabs>
        ) : (
          onScreen
        )}
      </SheetContent>
    </Sheet>
  )
}
