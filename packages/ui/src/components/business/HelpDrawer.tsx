'use client'

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { ArrowLeft, BookOpen, Link2, Maximize2, PlayCircle, Search, X } from 'lucide-react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import type { I18nText } from '../../i18n/msg'
import { useUrlSync } from '../../hooks/useUrlSync'
import { fold } from '../../utils/fold'
import { cn } from '../../utils'
import { PAGE_CHROME } from '../../layouts/shell/page-chrome'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Skeleton } from '../../ui/skeleton'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '../../ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs'
import {
  HelpLinkChips,
  HelpParentBanner,
  HelpSection,
  HelpSectionNav,
  HelpSteps,
  type HelpArticleSection,
} from './help/primitives'
import { HELP_DRAWER_ATTR, dismissHelpTarget, useHelpPeek } from './help/spotlight'

/**
 * One help article. Structured fields (steps, tips…) render in a fixed order;
 * `content` takes anything, e.g. your markdown rendered into the `Help*`
 * primitives.
 */
export interface HelpArticle {
  id: string
  title: I18nText
  /** The lead: 16 px text before everything else. */
  summary?: I18nText
  /**
   * A free-form body (headings, tables, the `Help*` primitives), rendered after
   * `summary` and ahead of the steps.
   */
  content?: ReactNode
  /** The 36 px tile in the header and on the article's card. Default: a book. */
  icon?: ReactNode
  /** A line above the title, e.g. "Area · Group". */
  eyebrow?: I18nText
  /**
   * Pills under the title, one per `HelpSection` of `content` (`id` is the
   * section's): a click scrolls to it, the one being read is marked.
   */
  sections?: HelpArticleSection[]
  /**
   * The guide this article is a part of (e.g. the help of a dialog inside a
   * screen's guide): a "Part of the guide" banner, and the eyebrow
   * "Dialog · <title>" unless `eyebrow` is set.
   */
  parent?: { title: I18nText; href: string }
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
  /** The day the article was last reviewed: "Updated on <date>" in the footer (date-only, no time-zone shift). */
  checkedAt?: Date | string
  /** Shows an "Open as page" icon link in the header, navigating to this URL (e.g. the article's own page). */
  href?: string
  /** When the user read it: shows "Read on <date>" and replaces "Mark as read" (with `onUnread`, by "Mark as unread"). */
  readAt?: Date | string
}

export interface HelpDrawerProps {
  /**
   * The articles for a key (the URL param's value: a screen, area or section of your app). One
   * article opens directly; several show as cards, each opening its article. May return a
   * Promise (articles fetched from an API): the drawer shows a skeleton until it resolves,
   * calls it again when the key changes and after `onRead`/`onUnread` settle.
   */
  getArticles: (key: string) => readonly HelpArticle[] | Promise<readonly HelpArticle[]>
  /**
   * One article by id, tried before `getArticles`: when it finds one, the drawer shows that article
   * alone. Also turns on "Copy link" on each article (`?<param>=<article id>`). May return a Promise.
   * Ids and `getArticles` keys share that one value, so an article id must differ from every key.
   */
  getArticle?: (id: string) => HelpArticle | undefined | Promise<HelpArticle | undefined>
  /** URL param that opens the drawer; its value is the key. Default: `'help'`. */
  param?: string
  /**
   * A second tab after "On this screen" (a search, a contact form, a glossary). With
   * `search: true` it is the help's search: opening it focuses its first input (render
   * `HelpSearchResults` in it), and the header has no Search button beside it.
   */
  extraTab?: { label: I18nText; content: ReactNode; search?: boolean }
  /** A search box over the "On this screen" cards, by title (case- and accent-insensitive), and the header's Search button (without a search `extraTab`). */
  searchable?: boolean
  /** Shows "Mark as read" on an open article not yet read (no `readAt`). */
  onRead?: (articleId: string) => void | Promise<void>
  /** Shows "Mark as unread" on an open article with `readAt`. */
  onUnread?: (articleId: string) => void | Promise<void>
  /**
   * "Was this helpful?" with Yes / No in the footer. Called once per article and session; then
   * the buttons give way to a thank-you line.
   */
  onFeedback?: (articleId: string, helpful: boolean) => void | Promise<void>
  /** A fixed line at the bottom, in both tabs, below "Was this helpful?" (a link to the support, the version). */
  footer?: ReactNode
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

const iconButton =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function IconTile({ icon, className }: { icon?: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden='true'
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:h-[18px] [&_svg]:w-[18px]',
        className
      )}
    >
      {icon ?? <BookOpen />}
    </span>
  )
}

type CopyState = { status: 'idle' } | { status: 'copied' } | { status: 'failed'; url: string }

function useCopy() {
  const [copy, setCopy] = useState<CopyState>({ status: 'idle' })
  useEffect(() => {
    if (copy.status !== 'copied') return
    const timer = setTimeout(() => setCopy({ status: 'idle' }), 2000)
    return () => clearTimeout(timer)
  }, [copy])
  const run = async (href: string) => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API unavailable')
      await navigator.clipboard.writeText(href)
      setCopy({ status: 'copied' })
    } catch {
      setCopy({ status: 'failed', url: href })
    }
  }
  return [copy, run] as const
}

// Session memory of the answered articles: the thank-you line stays after the drawer closes.
const answered = new Set<string>()

function Feedback({ articleId, onFeedback }: { articleId: string; onFeedback: NonNullable<HelpDrawerProps['onFeedback']> }) {
  const t = useTelamonjsT()
  const [done, setDone] = useState(() => answered.has(articleId))
  if (done)
    return (
      <span role='status' className='text-xs font-medium text-muted-foreground'>
        {t('business.help.thanks')}
      </span>
    )
  const answer = (helpful: boolean) => {
    if (answered.has(articleId)) return
    answered.add(articleId)
    setDone(true)
    void Promise.resolve(onFeedback(articleId, helpful)).catch(() => {})
  }
  return (
    <div className='flex items-center gap-2'>
      <span className='text-xs text-muted-foreground'>{t('business.help.helpful')}</span>
      <Button data-testid='help-feedback-yes' type='button' variant='outline' size='sm' className='h-7 px-2.5 text-xs' onClick={() => answer(true)}>
        {t('business.help.yes')}
      </Button>
      <Button data-testid='help-feedback-no' type='button' variant='outline' size='sm' className='h-7 px-2.5 text-xs' onClick={() => answer(false)}>
        {t('business.help.no')}
      </Button>
    </div>
  )
}

/** The body of one article: lead, free-form content, then the structured fields. */
function ArticleBody({
  article,
  titleId,
  onRead,
  onUnread,
}: {
  article: HelpArticle
  titleId: string
  onRead?: (id: string) => void
  onUnread?: (id: string) => void
}) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const title = text(article.title) ?? article.id
  const readAt = article.readAt
  const readDate =
    readAt === undefined
      ? ''
      : typeof readAt === 'string' && DATE_ONLY.test(readAt)
        ? format.civilDate(readAt, 'medium')
        : Number.isNaN(new Date(readAt).getTime())
          ? ''
          : format.date(readAt, 'medium')
  const action = readAt !== undefined
    ? onUnread && { onClick: () => onUnread(article.id), label: 'markUnread' as const }
    : onRead && { onClick: () => onRead(article.id), label: 'markRead' as const }
  const sectionId = (key: string) => `help-${article.id}-${key}`
  return (
    <article aria-labelledby={titleId} data-testid={`help-article-${article.id}`} className='space-y-6'>
      {(article.summary || article.content != null || article.media) && (
        <div className='space-y-4'>
          {article.summary && <p className='text-base leading-relaxed text-foreground'>{text(article.summary)}</p>}
          {article.content != null && <div className='space-y-6 text-sm text-foreground'>{article.content}</div>}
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
        </div>
      )}
      {article.before && article.before.length > 0 && (
        <HelpSection id={sectionId('before')} title={t('business.help.before')}>
          <ul className='list-disc space-y-1 pl-5 text-sm text-muted-foreground'>
            {article.before.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </HelpSection>
      )}
      {article.steps && article.steps.length > 0 && <HelpSteps steps={article.steps} />}
      {article.troubleshooting && article.troubleshooting.length > 0 && (
        <HelpSection id={sectionId('troubleshooting')} title={t('business.help.troubleshooting')}>
          <dl className='space-y-2 text-sm'>
            {article.troubleshooting.map((item, i) => (
              <div key={i}>
                <dt className='font-medium text-foreground'>{item.problem}</dt>
                <dd className='text-muted-foreground'>{item.fix}</dd>
              </div>
            ))}
          </dl>
        </HelpSection>
      )}
      {article.tips && article.tips.length > 0 && (
        <HelpSection id={sectionId('tips')} title={t('business.help.tips')}>
          <ul className='list-disc space-y-1 pl-5 text-sm text-muted-foreground'>
            {article.tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </HelpSection>
      )}
      {article.related && article.related.length > 0 && (
        <HelpSection id={sectionId('related')} title={t('business.help.related')}>
          <HelpLinkChips links={article.related} />
        </HelpSection>
      )}
      {(readDate || action) && (
        <div className='flex items-center justify-between gap-2 text-xs text-muted-foreground'>
          <span>{readDate && t('business.help.readOn', { date: readDate })}</span>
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

/** Everything inside the sheet for one key; keyed by it, so the view and search reset with the screen. */
function DrawerView({
  articles,
  drawerTitle,
  extraTab,
  searchable,
  onRead,
  onUnread,
  onFeedback,
  footer,
  linkTo,
  isCurrent,
}: {
  articles: Loaded
  drawerTitle: string
  extraTab?: HelpDrawerProps['extraTab']
  searchable?: boolean
  onRead?: (id: string) => void
  onUnread?: (id: string) => void
  onFeedback?: HelpDrawerProps['onFeedback']
  footer?: ReactNode
  linkTo?: (id: string) => string
  isCurrent: (link: HTMLAnchorElement) => boolean
}) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const titleId = useId()
  const [tab, setTab] = useState('screen')
  const [openId, setOpenId] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  const [query, setQuery] = useState('')
  const [copy, runCopy] = useCopy()
  const scrollRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const extraRef = useRef<HTMLDivElement>(null)
  // a new object per request, so asking twice focuses twice
  const [focusSearch, setFocusSearch] = useState<{ where: 'screen' | 'extra' } | null>(null)

  const list = Array.isArray(articles) ? (articles as readonly HelpArticle[]) : null
  const article =
    tab !== 'screen' || !list
      ? null
      : openId
        ? (list.find(a => a.id === openId) ?? null)
        : list.length === 1 && !showList
          ? list[0]!
          : null
  const canGoBack = !!article && !!list && list.length > 1

  // the search field exists only after the switch renders (a tab panel's content one frame later)
  useEffect(() => {
    if (!focusSearch) return
    const frame = requestAnimationFrame(() => {
      const el =
        focusSearch.where === 'extra'
          ? extraRef.current?.querySelector<HTMLElement>('input, textarea')
          : searchRef.current
      el?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [focusSearch])

  // a new article starts at the top
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 })
  }, [article?.id])

  const onSearch = () => {
    setTab('screen')
    setOpenId(null)
    setShowList(true)
    setFocusSearch({ where: 'screen' })
  }

  // A link to the key already open changes no key, so nothing remounts: show its articles from here
  const onLink = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]:not([href^="#"], [target="_blank"])')
    if (!link || !isCurrent(link)) return
    setTab('screen')
    setOpenId(null)
    setShowList(false)
    setQuery('')
  }

  const articleTitle = article ? (text(article.title) ?? article.id) : ''
  const parentTitle = article?.parent ? (text(article.parent.title) ?? '') : ''
  const eyebrow = article
    ? (text(article.eyebrow) ?? (article.parent ? t('business.help.dialogEyebrow', { parent: parentTitle }) : undefined))
    : undefined
  const updated = article ? format.civilDate(article.checkedAt, 'medium') : ''
  const showFooter = !!article && (!!onFeedback || !!updated)

  const q = fold(query.trim())
  const screen = (() => {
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
      return (
        <p role='alert' className='text-sm text-destructive'>
          {t('business.help.loadError')}
        </p>
      )
    if (articles.length === 0) return <p className='text-sm text-muted-foreground'>{t('business.help.empty')}</p>
    if (article)
      return (
        <div className='space-y-4'>
          {canGoBack && (
            <button
              data-testid='help-back'
              type='button'
              onClick={() => {
                setOpenId(null)
                setShowList(true)
              }}
              className='inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            >
              <ArrowLeft aria-hidden='true' className='h-3.5 w-3.5' />
              {t('business.help.allGuides')}
            </button>
          )}
          <ArticleBody article={article} titleId={titleId} onRead={onRead} onUnread={onUnread} />
        </div>
      )
    const shown = q ? articles.filter(a => fold(text(a.title) ?? a.id).includes(q)) : articles
    return (
      <div className='space-y-4'>
        {searchable && (
          <Input
            ref={searchRef}
            type='search'
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('business.help.search')}
            aria-label={t('business.help.searchLabel')}
          />
        )}
        {shown.length > 0 ? (
          <ul className='space-y-2' data-testid='help-article-list'>
            {shown.map(a => (
              <li key={a.id}>
                <button
                  data-testid={`help-card-${a.id}`}
                  type='button'
                  data-article-id={a.id}
                  onClick={() => setOpenId(a.id)}
                  className='flex w-full items-start gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                >
                  <IconTile icon={a.icon} className='h-8 w-8 [&_svg]:h-4 [&_svg]:w-4' />
                  <span className='min-w-0 flex-1'>
                    <span className='block text-sm font-semibold text-foreground'>{text(a.title) ?? a.id}</span>
                    {a.summary && (
                      <span className='mt-0.5 line-clamp-2 block text-xs text-muted-foreground'>{text(a.summary)}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-sm text-muted-foreground'>{t('business.help.noResults')}</p>
        )}
      </div>
    )
  })()

  const sections = article?.sections && article.sections.length > 0 ? article.sections : null

  return (
    <Tabs value={tab} onValueChange={setTab} className='flex min-h-0 flex-1 flex-col'>
      <header data-slot='help-header' className={cn('shrink-0 space-y-3 border-b border-border bg-background px-4 pb-3 pt-4', PAGE_CHROME)}>
        <div className='flex items-start gap-3'>
          <IconTile icon={article?.icon} />
          <div className='min-w-0 flex-1 pt-px'>
            {eyebrow && (
              <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>{eyebrow}</p>
            )}
            <SheetTitle className={cn('text-base font-semibold leading-snug', article && 'sr-only')}>{drawerTitle}</SheetTitle>
            {article && (
              <h3 id={titleId} className='text-base font-semibold leading-snug text-foreground'>
                {articleTitle}
              </h3>
            )}
            <SheetDescription className='sr-only'>{t('business.help.description')}</SheetDescription>
          </div>
          <div className='-mr-1.5 flex shrink-0 items-center'>
            {searchable && !extraTab?.search && (
              <button type='button' className={iconButton} aria-label={t('business.help.searchHelp')} onClick={onSearch}>
                <Search aria-hidden='true' className='h-4 w-4' />
              </button>
            )}
            {article && linkTo && (
              <button
                type='button'
                className={iconButton}
                aria-label={t('business.help.copyLinkItem', { item: articleTitle })}
                data-tooltip-text={t('business.help.copyLink')}
                onClick={() => void runCopy(linkTo(article.id))}
              >
                <Link2 aria-hidden='true' className='h-4 w-4' />
              </button>
            )}
            {article?.href && (
              <Link
                href={article.href}
                className={iconButton}
                aria-label={t('business.help.openAsPageItem', { item: articleTitle })}
                data-tooltip-text={t('business.help.openAsPage')}
              >
                <Maximize2 aria-hidden='true' className='h-4 w-4' />
              </Link>
            )}
            <SheetClose className={iconButton} aria-label={t('common.close')}>
              <X aria-hidden='true' className='h-4 w-4' />
            </SheetClose>
          </div>
        </div>
        {article && linkTo && (
          <div className={cn('space-y-1', copy.status === 'idle' && 'hidden')}>
            <p role='status' className='text-xs text-muted-foreground'>
              {copy.status === 'copied'
                ? t('business.help.linkCopied')
                : copy.status === 'failed'
                  ? t('business.help.copyFailed')
                  : null}
            </p>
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
        )}
        {extraTab && (
          <TabsList className='flex h-9 w-full rounded-lg bg-muted p-1 pb-1'>
            <TabsTrigger
              value='screen'
              className='h-7 flex-1 rounded-md text-sm data-[state=active]:bg-background data-[state=active]:shadow-sm'
            >
              {t('business.help.onThisScreen')}
            </TabsTrigger>
            <TabsTrigger
              value='extra'
              // a click (Enter and Space too), not the arrow keys: those stay on the tabs
              onClick={extraTab.search ? () => setFocusSearch({ where: 'extra' }) : undefined}
              className='h-7 flex-1 rounded-md text-sm data-[state=active]:bg-background data-[state=active]:shadow-sm'
            >
              {text(extraTab.label)}
            </TabsTrigger>
          </TabsList>
        )}
        {sections && tab === 'screen' && (
          <HelpSectionNav key={article!.id} sections={sections} scroller={() => scrollRef.current} label={t('business.help.sections')} />
        )}
      </header>
      {article?.parent && tab === 'screen' && <HelpParentBanner title={article.parent.title} href={article.parent.href} />}
      <div ref={scrollRef} data-slot='help-body' className='min-h-0 flex-1 overflow-y-auto px-4 py-5' onClick={onLink}>
        {extraTab ? (
          <>
            <TabsContent value='screen' className='mt-0 border-0 p-0'>
              {screen}
            </TabsContent>
            <TabsContent value='extra' className='mt-0 border-0 p-0' ref={extraRef}>
              {extraTab.content}
            </TabsContent>
          </>
        ) : (
          screen
        )}
      </div>
      {showFooter && tab === 'screen' && (
        <footer
          data-slot='help-footer'
          className='flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-background px-4 py-2.5'
        >
          {onFeedback ? <Feedback key={article!.id} articleId={article!.id} onFeedback={onFeedback} /> : <span />}
          {updated && <span className='text-xs text-muted-foreground'>{t('business.help.updatedOn', { date: updated })}</span>}
        </footer>
      )}
      {footer && (
        <div
          data-slot='help-app-footer'
          className='shrink-0 border-t border-border bg-background px-4 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+0.625rem)]'
          onClick={onLink}
        >
          {footer}
        </div>
      )}
    </Tabs>
  )
}

/**
 * Help in a right-side drawer, opened by a URL param (`?help=<key>`): the app's articles for that
 * key under "On this screen", and an optional second tab. Closing removes the param. Open it from
 * a button in `AdminShell` `headerActions` (see `useActiveNavigation()` for the current area), or
 * from a dialog's `helpKey`.
 */
export function HelpDrawer({
  getArticles,
  getArticle,
  param = 'help',
  extraTab,
  searchable,
  onRead,
  onUnread,
  onFeedback,
  footer,
  title,
  size = 'md',
}: HelpDrawerProps) {
  const t = useTelamonjsT()
  const text = useText()
  const { getParam, setParam } = useUrlSync()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const key = getParam(param)
  const peek = useHelpPeek()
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

  return (
    <Sheet open={!!key} onOpenChange={open => !open && setParam(param, null, { replace: true })}>
      <SheetContent
        side='right'
        showClose={false}
        {...{ [HELP_DRAWER_ATTR]: '' }}
        data-peek={peek || undefined}
        className={cn(
          'flex w-full flex-col gap-0 overflow-hidden p-0',
          DRAWER_WIDTH[size],
          // "Show on screen": a strip at the right edge, above the spotlight; out of
          // the way when the element sits under the strip
          peek && 'z-[101] !w-14 !max-w-14',
          peek === 'hidden' && 'invisible'
        )}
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
        // a click on the spotlight ends it, it does not close the drawer
        onPointerDownOutside={e => {
          if ((e.target as Element | null)?.closest?.('[data-help-spotlight]')) e.preventDefault()
        }}
      >
        {peek && (
          <button
            type='button'
            onClick={() => dismissHelpTarget()}
            aria-label={t('business.help.restore')}
            className='flex h-full w-full flex-col items-center gap-2 pt-4 text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
          >
            <IconTile />
          </button>
        )}
        <div className={cn('flex min-h-0 flex-1 flex-col', peek && 'hidden')}>
          <DrawerView
            key={key ?? ''}
            articles={articles}
            drawerTitle={text(title) ?? t('business.help.title')}
            extraTab={extraTab}
            searchable={searchable}
            onRead={reloading(onRead)}
            onUnread={reloading(onUnread)}
            onFeedback={onFeedback}
            footer={footer}
            linkTo={linkTo}
            isCurrent={link =>
              link.origin === window.location.origin && new URLSearchParams(link.search).get(param) === key
            }
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
