'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Link2, Maximize2, PlayCircle } from 'lucide-react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import type { I18nText } from '../../i18n/msg'
import { useUrlSync } from '../../hooks/useUrlSync'
import { fold } from '../../utils/fold'
import { Button, buttonVariants } from '../../ui/button'
import { Input } from '../../ui/input'
import { Skeleton } from '../../ui/skeleton'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs'

/** One help article, rendered as structured content (no markdown). */
export interface HelpArticle {
  id: string
  title: I18nText
  summary?: I18nText
  /**
   * A free-form body (headings, tables, any markup), rendered after `summary` and
   * ahead of the steps, neither numbered nor muted.
   */
  content?: ReactNode
  /** Rendered under "Before you start", ahead of the steps. */
  before?: ReactNode[]
  /** Numbered steps; a step without `title` is a single text. */
  steps?: Array<{ title?: I18nText; body: ReactNode }>
  /** Rendered under "If something goes wrong", after the steps. */
  troubleshooting?: Array<{ problem: ReactNode; fix: ReactNode }>
  /** A video, as an external link that opens in a new tab (not embedded). */
  media?: { kind: 'video'; href: string; title: I18nText }
  tips?: ReactNode[]
  related?: Array<{ title: I18nText; href: string }>
  /** The day the article was last reviewed (date-only, no time-zone shift). */
  checkedAt?: Date | string
  /** Shows an "Open as page" icon link next to the title, navigating to this URL (e.g. the article's own page). */
  href?: string
  /** When the user read it: shows "Read on <date>" and replaces "Mark as read" (with `onUnread`, by "Mark as unread"). */
  readAt?: Date | string
}

export interface HelpDrawerProps {
  /**
   * The articles for a key (the URL param's value: a screen, area or section of your app). May
   * return a Promise (articles fetched from an API): the drawer shows a skeleton until it
   * resolves, calls it again when the key changes and after `onRead`/`onUnread` settle.
   */
  getArticles: (key: string) => readonly HelpArticle[] | Promise<readonly HelpArticle[]>
  /**
   * One article by id, tried before `getArticles`: when it finds one, the drawer shows that article
   * alone. Also turns on "Copy link" on each article (`?<param>=<article id>`). May return a Promise.
   */
  getArticle?: (id: string) => HelpArticle | undefined | Promise<HelpArticle | undefined>
  /** URL param that opens the drawer; its value is the key. Default: `'help'`. */
  param?: string
  /** A second tab after "On this screen" (a search, a contact form, a glossary). */
  extraTab?: { label: I18nText; content: ReactNode }
  /** A search box over the "On this screen" articles, by title (case- and accent-insensitive). */
  searchable?: boolean
  /** Shows "Mark as read" on each article not yet read (no `readAt`). */
  onRead?: (articleId: string) => void | Promise<void>
  /** Shows "Mark as unread" on each article with `readAt`. */
  onUnread?: (articleId: string) => void | Promise<void>
  /** Drawer title. Default: "Help". */
  title?: I18nText
  /** Drawer width from `sm` up: `'md'` 448 px (default), `'lg'` 576 px, `'xl'` 672 px. Always full width on phones. */
  size?: 'md' | 'lg' | 'xl'
}

const DRAWER_WIDTH = { md: 'sm:max-w-md', lg: 'sm:max-w-xl', xl: 'sm:max-w-2xl' } as const

/** What "On this screen" shows: the articles, or a fetch still running or failed. */
type Loaded = readonly HelpArticle[] | 'loading' | 'failed'

const isPromise = <T,>(v: T | Promise<T>): v is Promise<T> =>
  typeof (v as { then?: unknown } | null)?.then === 'function'

/**
 * The articles of `key`: a synchronous lookup renders on the spot (called each render, as
 * before); a Promise is started once per key and `version` and awaited, the last result kept
 * while a reload runs.
 */
function useArticles(
  key: string | null,
  version: number,
  getArticles: HelpDrawerProps['getArticles'],
  getArticle: HelpDrawerProps['getArticle']
): Loaded {
  const [started, setStarted] = useState<{
    key: string
    version: number
    promise: Promise<readonly HelpArticle[]>
  } | null>(null)
  const [loaded, setLoaded] = useState<{ key: string; articles: Loaded } | null>(null)
  let now: readonly HelpArticle[] | Promise<readonly HelpArticle[]> = []
  if (key && started?.key === key && started.version === version) {
    now = started.promise
  } else if (key) {
    const one = getArticle?.(key)
    now = isPromise(one) ? one.then(a => (a ? [a] : getArticles(key))) : one ? [one] : getArticles(key)
    // a fetch must not start again on every render: kept until the key or version changes
    if (isPromise(now)) setStarted({ key, version, promise: now })
  }
  const pending = isPromise(now) ? now : null
  useEffect(() => {
    if (!key || !pending) return
    let live = true
    pending.then(
      articles => live && setLoaded({ key, articles }),
      () => live && setLoaded({ key, articles: 'failed' })
    )
    return () => {
      live = false
    }
  }, [key, pending])
  if (!pending) return now as readonly HelpArticle[]
  return loaded?.key === key ? loaded.articles : 'loading'
}

/** A bare `YYYY-MM-DD` is a civil day; anything else is an instant. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

type CopyState = { status: 'idle' } | { status: 'copied' } | { status: 'failed'; url: string }

function CopyLink({ title, url }: { title: string; url: () => string }) {
  const t = useTelamonjsT()
  const [copy, setCopy] = useState<CopyState>({ status: 'idle' })

  useEffect(() => {
    if (copy.status !== 'copied') return
    const timer = setTimeout(() => setCopy({ status: 'idle' }), 2000)
    return () => clearTimeout(timer)
  }, [copy])

  const onCopy = async () => {
    const href = url()
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API unavailable')
      await navigator.clipboard.writeText(href)
      setCopy({ status: 'copied' })
    } catch {
      setCopy({ status: 'failed', url: href })
    }
  }

  return (
    <div className='flex shrink-0 flex-col items-end gap-1'>
      <div className='flex items-center gap-2'>
        <span role='status' className='text-xs text-muted-foreground'>
          {copy.status === 'copied' ? t('business.help.linkCopied') : copy.status === 'failed' ? t('business.help.copyFailed') : null}
        </span>
        <Button type='button' variant='ghost' size='sm' aria-label={t('business.help.copyLinkItem', { item: title })} onClick={onCopy}>
          <Link2 aria-hidden='true' className='h-4 w-4' />
          {t('business.help.copyLink')}
        </Button>
      </div>
      {copy.status === 'failed' && (
        <Input
          readOnly
          value={copy.url}
          aria-label={t('business.help.link')}
          onFocus={e => e.currentTarget.select()}
          className='h-8 text-xs'
        />
      )}
    </div>
  )
}

function Article({
  article,
  onRead,
  onUnread,
  linkTo,
}: {
  article: HelpArticle
  onRead?: (id: string) => void
  onUnread?: (id: string) => void
  linkTo?: (id: string) => string
}) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const headingId = useId()
  const title = text(article.title) ?? article.id
  const reviewed = format.civilDate(article.checkedAt, 'medium')
  const readAt = article.readAt
  const readDate =
    readAt === undefined
      ? ''
      : typeof readAt === 'string' && DATE_ONLY.test(readAt)
        ? format.civilDate(readAt, 'medium')
        : Number.isNaN(new Date(readAt).getTime())
          ? ''
          : format.date(readAt, 'medium')
  const isRead = readAt !== undefined
  const action = isRead
    ? onUnread && { onClick: () => onUnread(article.id), label: 'markUnread' as const }
    : onRead && { onClick: () => onRead(article.id), label: 'markRead' as const }
  const section = (key: string, label: string, children: ReactNode) => (
    <section aria-labelledby={`${headingId}-${key}`} className='space-y-1'>
      <h4 id={`${headingId}-${key}`} className='text-sm font-medium text-foreground'>
        {label}
      </h4>
      {children}
    </section>
  )
  return (
    <article aria-labelledby={headingId} data-testid={`help-article-${article.id}`} className='space-y-3'>
      {linkTo || article.href ? (
        <div className='flex items-start justify-between gap-2'>
          <h3 id={headingId} className='text-base font-semibold text-foreground'>
            {title}
          </h3>
          <div className='flex shrink-0 items-start gap-1'>
            {article.href && (
              <Link
                href={article.href}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                aria-label={t('business.help.openAsPageItem', { item: title })}
                data-tooltip-text={t('business.help.openAsPage')}
              >
                <Maximize2 aria-hidden='true' className='h-4 w-4' />
              </Link>
            )}
            {linkTo && <CopyLink title={title} url={() => linkTo(article.id)} />}
          </div>
        </div>
      ) : (
        <h3 id={headingId} className='text-base font-semibold text-foreground'>
          {title}
        </h3>
      )}
      {article.summary && <p className='text-sm text-muted-foreground'>{text(article.summary)}</p>}
      {article.content != null && <div className='text-sm text-foreground'>{article.content}</div>}
      {article.media && (
        <a
          href={article.media.href}
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline'
        >
          <PlayCircle aria-hidden='true' className='h-4 w-4' />
          {text(article.media.title)}{' '}
          <span className='sr-only'>{t('business.help.newTab')}</span>
        </a>
      )}
      {article.before &&
        article.before.length > 0 &&
        section(
          'before',
          t('business.help.before'),
          <ul className='list-disc space-y-1 pl-5 text-sm text-muted-foreground'>
            {article.before.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}
      {article.steps && article.steps.length > 0 && (
        <ol className='list-decimal space-y-2 pl-5 text-sm'>
          {article.steps.map((step, i) => (
            <li key={i}>
              {step.title !== undefined && <p className='font-medium text-foreground'>{text(step.title)}</p>}
              <div className='text-muted-foreground'>{step.body}</div>
            </li>
          ))}
        </ol>
      )}
      {article.troubleshooting &&
        article.troubleshooting.length > 0 &&
        section(
          'troubleshooting',
          t('business.help.troubleshooting'),
          <dl className='space-y-2 text-sm'>
            {article.troubleshooting.map((item, i) => (
              <div key={i}>
                <dt className='font-medium text-foreground'>{item.problem}</dt>
                <dd className='text-muted-foreground'>{item.fix}</dd>
              </div>
            ))}
          </dl>
        )}
      {article.tips &&
        article.tips.length > 0 &&
        section(
          'tips',
          t('business.help.tips'),
          <ul className='list-disc space-y-1 pl-5 text-sm text-muted-foreground'>
            {article.tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        )}
      {article.related &&
        article.related.length > 0 &&
        section(
          'related',
          t('business.help.related'),
          <ul className='space-y-1 text-sm'>
            {article.related.map(r => (
              <li key={r.href}>
                <Link href={r.href} className='text-primary underline-offset-4 hover:underline'>
                  {text(r.title)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      {(reviewed || readDate || action) && (
        <div className='flex items-center justify-between gap-2 text-xs text-muted-foreground'>
          <span className='flex flex-col'>
            {reviewed && <span>{t('business.help.reviewed', { date: reviewed })}</span>}
            {readDate && <span>{t('business.help.readOn', { date: readDate })}</span>}
          </span>
          {action && (
            <Button
              type='button'
              variant='outline'
              size='sm'
              aria-label={t(`business.help.${action.label}Item`, { item: title })}
              onClick={action.onClick}
            >
              {t(`business.help.${action.label}`)}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

/** The "On this screen" content; keyed by the URL value so the search resets with the screen. */
function OnScreen({
  articles,
  searchable,
  ...articleProps
}: {
  articles: Loaded
  searchable?: boolean
  onRead?: (id: string) => void
  onUnread?: (id: string) => void
  linkTo?: (id: string) => string
}) {
  const t = useTelamonjsT()
  const text = useText()
  const [query, setQuery] = useState('')
  const q = fold(query.trim())

  if (articles === 'loading')
    return (
      <div role='status' aria-label={t('business.help.loading')} className='space-y-3' data-testid='help-loading'>
        <Skeleton className='h-5 w-2/3' />
        <Skeleton className='h-4 w-full' />
        <Skeleton className='h-4 w-5/6' />
        <Skeleton className='h-4 w-3/4' />
      </div>
    )
  if (articles === 'failed')
    return <p role='alert' className='text-sm text-destructive'>{t('business.help.loadError')}</p>
  const shown = q ? articles.filter(a => fold(text(a.title) ?? a.id).includes(q)) : articles
  if (articles.length === 0) return <p className='text-sm text-muted-foreground'>{t('business.help.empty')}</p>
  const list =
    shown.length > 0 ? (
      <div className='space-y-8'>
        {shown.map(a => (
          <Article key={a.id} article={a} {...articleProps} />
        ))}
      </div>
    ) : (
      <p className='text-sm text-muted-foreground'>{t('business.help.noResults')}</p>
    )
  if (!searchable) return list
  return (
    <div className='space-y-4'>
      <Input
        type='search'
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder={t('business.help.search')}
        aria-label={t('business.help.searchLabel')}
      />
      {list}
    </div>
  )
}

/**
 * Help in a right-side drawer, opened by a URL param (`?help=<key>`): the app's articles for that
 * key under "On this screen", and an optional second tab. Closing removes the param. Open it from
 * a button in `AdminShell` `headerActions` (see `useActiveNavigation()` for the current area).
 */
export function HelpDrawer({
  getArticles,
  getArticle,
  param = 'help',
  extraTab,
  searchable,
  onRead,
  onUnread,
  title,
  size = 'md',
}: HelpDrawerProps) {
  const t = useTelamonjsT()
  const text = useText()
  const { getParam, setParam } = useUrlSync()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const key = getParam(param)
  // bumped after onRead/onUnread settle: an async getArticles brings the new `readAt`
  const [version, setVersion] = useState(0)
  // Opened by a URL param, the drawer has no Radix trigger to refocus on close:
  // without this, focus falls to <body> (out of a dialog the drawer opened over)
  const returnFocus = useRef<HTMLElement | null>(null)
  const articles = useArticles(key, version, getArticles, getArticle)
  const reloading = (fn?: (id: string) => void | Promise<void>) =>
    fn &&
    ((id: string) => {
      void Promise.resolve(fn(id)).then(() => setVersion(v => v + 1))
    })
  // The current page with `param` pointing at the article, other params kept.
  const linkTo = getArticle
    ? (id: string) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set(param, id)
        return `${window.location.origin}${pathname}?${params.toString()}`
      }
    : undefined

  const onScreen = (
    <OnScreen
      key={key ?? ''}
      articles={articles}
      searchable={searchable}
      onRead={reloading(onRead)}
      onUnread={reloading(onUnread)}
      linkTo={linkTo}
    />
  )

  return (
    <Sheet open={!!key} onOpenChange={open => !open && setParam(param, null, { replace: true })}>
      <SheetContent
        side='right'
        className={`flex w-full flex-col gap-4 overflow-y-auto ${DRAWER_WIDTH[size]}`}
        onOpenAutoFocus={() => {
          returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        }}
        onCloseAutoFocus={e => {
          const el = returnFocus.current
          returnFocus.current = null
          if (el?.isConnected) {
            e.preventDefault()
            el.focus()
          }
        }}
      >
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
