'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Info,
  Lightbulb,
  ScanSearch,
} from 'lucide-react'
import { cn } from '../../../utils'
import { STATUS_TONE_BADGE } from '../../../utils/color-presets'
import type { StatusTone } from '../../../types/dialog-header'
import { useTelamonjsT, useText } from '../../../i18n/use-t'
import type { I18nText } from '../../../i18n/msg'
import { showHelpTarget } from './spotlight'
import { pickActiveSection } from './utils'

/**
 * Building blocks for `HelpArticle.content`: render your own content (markdown
 * included) into these and the article reads like the rest of the drawer.
 */

const chip =
  'inline-flex items-center rounded-full border border-border bg-muted/60 px-2 py-0.5 text-xs font-medium text-muted-foreground'

// ── Kbd ─────────────────────────────────────────────────────────────────────

export interface KbdProps {
  children: ReactNode
  className?: string
}

/** A keyboard key: bordered, with a thicker bottom edge. */
export function Kbd({ children, className }: KbdProps) {
  return (
    <kbd
      className={cn(
        'inline-flex min-w-[1.5rem] items-center justify-center rounded-md border border-b-2 border-border bg-muted px-1.5 py-0.5 font-sans text-xs font-semibold leading-none text-foreground',
        className
      )}
    >
      {children}
    </kbd>
  )
}

// ── Section and subheading ──────────────────────────────────────────────────

export interface HelpSectionProps {
  /** Anchor of the section: the article's `sections[].id` scrolls here. */
  id: string
  title: I18nText
  /** Muted text beside the title, e.g. "6 dialogs". */
  aside?: I18nText
  children?: ReactNode
  className?: string
}

/** A titled part of an article, the target of the drawer's section pills. */
export function HelpSection({ id, title, aside, children, className }: HelpSectionProps) {
  const text = useText()
  const headingId = useId()
  return (
    <section id={id} aria-labelledby={headingId} data-help-section={id} className={cn('scroll-mt-4 space-y-3', className)}>
      <div className='flex items-baseline justify-between gap-3'>
        <h2 id={headingId} className='text-[15px] font-semibold text-foreground'>
          {text(title)}
        </h2>
        {aside !== undefined && <span className='shrink-0 text-xs text-muted-foreground'>{text(aside)}</span>}
      </div>
      {children}
    </section>
  )
}

/** A small uppercase label inside a section. */
export function HelpSubheading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h3 className={cn('text-[11px] font-semibold uppercase tracking-wide text-muted-foreground', className)}>
      {children}
    </h3>
  )
}

// ── Show on screen ──────────────────────────────────────────────────────────

export interface HelpShowOnScreenProps {
  /** The `data-help-target` to point at. */
  target: string
  /** Text under the highlighted element (e.g. the step title). */
  label?: I18nText
  className?: string
}

/** "Show on screen": highlights the `data-help-target` element on the page (see `showHelpTarget`). */
export function HelpShowOnScreen({ target, label, className }: HelpShowOnScreenProps) {
  const t = useTelamonjsT()
  const text = useText()
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    if (!missing) return
    const timer = setTimeout(() => setMissing(false), 2000)
    return () => clearTimeout(timer)
  }, [missing])
  return (
    <button
      data-testid='help-show-on-screen'
      type='button'
      data-help-show={target}
      onClick={e => {
        const result = showHelpTarget(target, { label: text(label), returnFocus: e.currentTarget })
        if (result !== 'shown') setMissing(true)
      }}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-2.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        missing && 'border-border bg-muted text-muted-foreground hover:bg-muted',
        className
      )}
    >
      <ScanSearch aria-hidden='true' className='h-3.5 w-3.5' />
      <span aria-live='polite'>{missing ? t('business.help.notOnScreen') : t('business.help.showOnScreen')}</span>
    </button>
  )
}

// ── Steps ───────────────────────────────────────────────────────────────────

export interface HelpStep {
  /** Left out: the step is its body alone. */
  title?: I18nText
  body?: ReactNode
  /** Short muted chips under the body, e.g. the UI labels the step mentions. */
  chips?: string[]
  /** `data-help-target` of the element the step is about: adds "Show on screen". */
  target?: string
}

/** A vertical timeline: numbered accent circles joined by a line. */
export function HelpSteps({ steps, className }: { steps: HelpStep[]; className?: string }) {
  const text = useText()
  return (
    <ol className={cn('space-y-0', className)}>
      {steps.map((step, i) => (
        <li key={i} className='relative flex gap-3 pb-5 last:pb-0'>
          {i < steps.length - 1 && (
            <span aria-hidden='true' className='absolute bottom-0 left-[13px] top-8 w-px bg-border' />
          )}
          <span
            aria-hidden='true'
            className='relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/30'
          >
            {i + 1}
          </span>
          <div className='min-w-0 flex-1 space-y-1.5 pt-0.5'>
            {step.title !== undefined && <p className='text-sm font-semibold text-foreground'>{text(step.title)}</p>}
            {step.body != null && <div className='text-sm leading-relaxed text-muted-foreground'>{step.body}</div>}
            {step.chips && step.chips.length > 0 && (
              <div className='flex flex-wrap gap-1.5'>
                {step.chips.map(c => (
                  <span key={c} className={chip}>
                    {c}
                  </span>
                ))}
              </div>
            )}
            {step.target && <HelpShowOnScreen target={step.target} label={step.title} />}
          </div>
        </li>
      ))}
    </ol>
  )
}

// ── Field cards / table ─────────────────────────────────────────────────────

export interface HelpField {
  name: ReactNode
  description: ReactNode
  /** A warning strip under the description. */
  caution?: ReactNode
  required?: boolean
}

const FIELDS_VIEW_KEY = 'telamonjs:help-fields-view'
type FieldsView = 'cards' | 'table'

// The Cards / Table choice, shared by every HelpFieldCards and kept across visits.
const viewListeners = new Set<() => void>()
let chosenView: FieldsView | null = null // this session's pick, also when storage refuses it
function readFieldsView(): FieldsView {
  if (chosenView) return chosenView
  try {
    return localStorage.getItem(FIELDS_VIEW_KEY) === 'table' ? 'table' : 'cards'
  } catch {
    return 'cards'
  }
}
function writeFieldsView(next: FieldsView) {
  chosenView = next
  try {
    localStorage.setItem(FIELDS_VIEW_KEY, next)
  } catch {
    // private mode: nothing kept
  }
  viewListeners.forEach(l => l())
}
const subscribeFieldsView = (l: () => void) => {
  viewListeners.add(l)
  return () => {
    viewListeners.delete(l)
  }
}

/** The form fields of a screen as cards, or (toggle, remembered) as a table. */
export function HelpFieldCards({ fields, className }: { fields: HelpField[]; className?: string }) {
  const t = useTelamonjsT()
  // localStorage is not there on the server: cards until hydrated
  const view = useSyncExternalStore(subscribeFieldsView, readFieldsView, (): FieldsView => 'cards')
  const choose = writeFieldsView
  const requiredPill = (
    <span className='rounded-full bg-red-100 px-1.5 py-px text-[10px] font-semibold uppercase text-red-700 dark:bg-red-900/60 dark:text-red-200'>
      {t('business.help.required')}
    </span>
  )
  const caution = (c: ReactNode) => (
    <div className='flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100'>
      <AlertTriangle aria-hidden='true' className='mt-px h-3.5 w-3.5 shrink-0' />
      <div>{c}</div>
    </div>
  )
  return (
    <div className={cn('space-y-2', className)}>
      {fields.length > 0 && (
        <div className='flex justify-end'>
          <SegmentedToggle
            label={t('business.help.viewAs')}
            value={view}
            onChange={choose}
            options={[
              { value: 'cards', label: t('business.help.cards') },
              { value: 'table', label: t('business.help.table') },
            ]}
          />
        </div>
      )}
      {view === 'cards' ? (
        <ul className='grid gap-2' data-help-fields='cards'>
          {fields.map((f, i) => (
            <li key={i} className='space-y-1.5 rounded-lg border border-border bg-card p-3'>
              <div className='flex items-center gap-2'>
                <span className='text-sm font-semibold text-foreground'>{f.name}</span>
                {f.required && requiredPill}
              </div>
              <div className='text-sm text-muted-foreground'>{f.description}</div>
              {f.caution != null && caution(f.caution)}
            </li>
          ))}
        </ul>
      ) : (
        <div className='overflow-x-auto rounded-lg border border-border' data-help-fields='table'>
          <table className='w-full text-left text-sm'>
            <thead className='bg-muted/60 text-xs text-muted-foreground'>
              <tr>
                <th className='px-3 py-2 font-medium'>{t('business.help.field')}</th>
                <th className='px-3 py-2 font-medium'>{t('business.help.fieldDescription')}</th>
                <th className='px-3 py-2 font-medium'>{t('business.help.notes')}</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {fields.map((f, i) => (
                <tr key={i} className='align-top'>
                  <td className='px-3 py-2 font-semibold text-foreground'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      {f.name}
                      {f.required && requiredPill}
                    </div>
                  </td>
                  <td className='px-3 py-2 text-muted-foreground'>{f.description}</td>
                  <td className='px-3 py-2'>{f.caution != null && caution(f.caution)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/** A muted track with a raised active segment (radio group semantics). */
export function SegmentedToggle<V extends string>({
  label,
  value,
  onChange,
  options,
  size = 'sm',
}: {
  label: string
  value: V
  onChange: (value: V) => void
  options: Array<{ value: V; label: ReactNode }>
  size?: 'sm' | 'md'
}) {
  return (
    <div
      role='radiogroup'
      aria-label={label}
      className={cn('inline-flex rounded-lg bg-muted p-0.5', size === 'md' && 'h-9 w-full p-1')}
    >
      {options.map(o => {
        const on = o.value === value
        return (
          <button
            data-testid={`help-toggle-${o.value}`}
            key={o.value}
            type='button'
            role='radio'
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              size === 'sm' ? 'h-6' : 'h-7 flex-1 text-sm',
              on && 'bg-background text-foreground shadow-sm'
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ── Status list ─────────────────────────────────────────────────────────────

export interface HelpStatusItem {
  label: ReactNode
  tone: StatusTone
  description: ReactNode
}

/** Statuses and what they mean: a tone pill, then the description. */
export function HelpStatusList({ items, className }: { items: HelpStatusItem[]; className?: string }) {
  return (
    <ul className={cn('divide-y divide-border rounded-lg border border-border', className)}>
      {items.map((item, i) => (
        <li key={i} className='flex items-start gap-3 px-3 py-2.5'>
          <span
            data-tone={item.tone}
            className={cn(
              // a long label wraps inside the column; the radius is a pill on one line
              'inline-flex w-28 shrink-0 justify-center rounded-xl border px-2 py-0.5 text-center text-xs font-medium [overflow-wrap:anywhere]',
              STATUS_TONE_BADGE[item.tone]
            )}
          >
            {item.label}
          </span>
          <span className='min-w-0 text-sm text-muted-foreground'>{item.description}</span>
        </li>
      ))}
    </ul>
  )
}

// ── Example ─────────────────────────────────────────────────────────────────

export interface HelpExampleProps {
  title?: I18nText
  items: Array<{ label: ReactNode; value: ReactNode; emphasis?: boolean }>
  className?: string
}

/** A worked example: label/value rows on a muted card. */
export function HelpExample({ title, items, className }: HelpExampleProps) {
  const text = useText()
  return (
    <div className={cn('space-y-2 rounded-lg bg-muted/60 p-3', className)}>
      {title !== undefined && <HelpSubheading>{text(title)}</HelpSubheading>}
      <dl className='grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm'>
        {items.map((item, i) => (
          <div key={i} className='contents'>
            <dt className='text-muted-foreground'>{item.label}</dt>
            <dd className={cn('text-right font-medium text-foreground', item.emphasis && 'font-semibold text-primary')}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// ── Callout ─────────────────────────────────────────────────────────────────

const CALLOUT = {
  info: { icon: Info, cls: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100' },
  warning: { icon: AlertTriangle, cls: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100' },
  tip: { icon: Lightbulb, cls: 'border-green-200 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950/50 dark:text-green-100' },
} as const

export interface HelpCalloutProps {
  tone?: keyof typeof CALLOUT
  children: ReactNode
  className?: string
}

/** A tinted note with an icon: `info`, `warning` or `tip`. */
export function HelpCallout({ tone = 'info', children, className }: HelpCalloutProps) {
  const { icon: Icon, cls } = CALLOUT[tone]
  return (
    <div data-tone={tone} className={cn('flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm', cls, className)}>
      <Icon aria-hidden='true' className='mt-0.5 h-4 w-4 shrink-0' />
      <div className='min-w-0 leading-relaxed'>{children}</div>
    </div>
  )
}

// ── FAQ ─────────────────────────────────────────────────────────────────────

/** Questions as an accordion: the first one open, one at a time. */
export function HelpFaq({
  items,
  className,
}: {
  items: Array<{ question: ReactNode; answer: ReactNode }>
  className?: string
}) {
  const [open, setOpen] = useState<number | null>(0)
  const baseId = useId()
  return (
    <div className={cn('divide-y divide-border rounded-lg border border-border', className)}>
      {items.map((item, i) => {
        const isOpen = open === i
        return (
          <div key={i}>
            <button
              data-testid={`help-faq-${i}`}
              type='button'
              aria-expanded={isOpen}
              aria-controls={`${baseId}-${i}`}
              onClick={() => setOpen(isOpen ? null : i)}
              className='flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
            >
              {item.question}
              <ChevronDown
                aria-hidden='true'
                className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')}
              />
            </button>
            <div id={`${baseId}-${i}`} hidden={!isOpen} className='px-3 pb-3 text-sm leading-relaxed text-muted-foreground'>
              {item.answer}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Links ───────────────────────────────────────────────────────────────────

export interface HelpLink {
  title: I18nText
  href: string
}

/** Rounded link pills, e.g. "Related guides". */
export function HelpLinkChips({ links, className }: { links: HelpLink[]; className?: string }) {
  const text = useText()
  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {links.map(l => (
        <li key={l.href}>
          <Link
            href={l.href}
            className='inline-flex items-center rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          >
            {text(l.title)}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** A 2-column grid of link tiles, e.g. the dialogs of a screen. */
export function HelpLinkGrid({
  links,
  className,
}: {
  links: Array<HelpLink & { icon?: ReactNode }>
  className?: string
}) {
  const text = useText()
  return (
    <ul className={cn('grid grid-cols-2 gap-2', className)}>
      {links.map(l => (
        <li key={l.href} className='min-w-0'>
          <Link
            href={l.href}
            className='flex h-12 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          >
            {l.icon && <span className='shrink-0 text-muted-foreground [&_svg]:h-4 [&_svg]:w-4'>{l.icon}</span>}
            <span className='min-w-0 truncate'>{text(l.title)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** A link to another help article, as a small tinted chip with a book icon. */
export function HelpInlineLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-px align-baseline text-[0.9em] font-medium text-primary hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <BookOpen aria-hidden='true' className='h-3 w-3' />
      {children}
    </Link>
  )
}

/** "Part of the guide <title>" with "See the full guide →": a section of a larger article. */
export function HelpParentBanner({ title, href, className }: HelpLink & { className?: string }) {
  const t = useTelamonjsT()
  const text = useText()
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-b border-border bg-muted/60 px-4 py-2 text-xs text-muted-foreground',
        className
      )}
    >
      <span className='min-w-0 truncate'>{t('business.help.partOf', { title: text(title) ?? '' })}</span>
      <Link
        href={href}
        className='inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        {t('business.help.seeFullGuide')}
        <ArrowRight aria-hidden='true' className='h-3 w-3' />
      </Link>
    </div>
  )
}

// ── Shortcuts ───────────────────────────────────────────────────────────────

/**
 * Keyboard shortcuts: each item's `keys` is a list of alternatives, each a
 * chord (`[['Ctrl', 'K'], ['/']]` reads "Ctrl+K or /").
 */
export function HelpShortcuts({
  items,
  className,
}: {
  items: Array<{ keys: string[][]; description: ReactNode }>
  className?: string
}) {
  return (
    <dl className={cn('grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-sm', className)}>
      {items.map((item, i) => (
        <div key={i} className='contents'>
          <dt className='flex flex-wrap items-center gap-1'>
            {item.keys.map((chord, j) => (
              <span key={j} className='inline-flex items-center gap-1'>
                {j > 0 && <span className='px-0.5 text-xs text-muted-foreground'>/</span>}
                {chord.map((k, n) => (
                  <Kbd key={n}>{k}</Kbd>
                ))}
              </span>
            ))}
          </dt>
          <dd className='text-muted-foreground'>{item.description}</dd>
        </div>
      ))}
    </dl>
  )
}

// ── Section nav (pills) ─────────────────────────────────────────────────────

export interface HelpArticleSection {
  id: string
  label: I18nText
  count?: number
}

/** Pills that scroll the body to each section, the current one marked. */
export function HelpSectionNav({
  sections,
  scroller,
  label,
}: {
  sections: HelpArticleSection[]
  scroller: () => HTMLElement | null
  label: string
}) {
  const text = useText()
  const [active, setActive] = useState<string | undefined>(sections[0]?.id)
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = scroller()
    if (!el) return
    const update = () => {
      const base = el.getBoundingClientRect().top
      const tops = sections.flatMap(s => {
        const target = el.querySelector<HTMLElement>(`#${CSS.escape(s.id)}`)
        return target ? [{ id: s.id, top: target.getBoundingClientRect().top - base + el.scrollTop }] : []
      })
      // at the bottom the last section is the current one, however short
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2 && el.scrollTop > 0
      setActive(atEnd ? tops[tops.length - 1]?.id : pickActiveSection(tops, el.scrollTop))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    return () => el.removeEventListener('scroll', update)
  }, [sections, scroller])
  // keep the current pill in view
  useEffect(() => {
    const pill = navRef.current?.querySelector<HTMLElement>('[aria-current="true"]')
    pill?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return (
    <nav ref={navRef} aria-label={label} className='-mx-4 overflow-x-auto px-4 [scrollbar-width:none]'>
      <ul className='flex w-max gap-1.5'>
        {sections.map(s => {
          const on = s.id === active
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={on ? 'true' : undefined}
                onClick={e => {
                  e.preventDefault()
                  const el = scroller()
                  const target = el?.querySelector<HTMLElement>(`#${CSS.escape(s.id)}`)
                  if (!el || !target) return
                  const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 12
                  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  el.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' })
                  setActive(s.id)
                }}
                className={cn(
                  'inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border px-3 text-xs transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  on
                    ? 'border-primary/40 bg-primary/10 font-semibold text-primary'
                    : 'border-border font-medium text-muted-foreground hover:text-foreground'
                )}
              >
                {text(s.label)}
                {s.count !== undefined && <span className='tabular-nums opacity-70'>{s.count}</span>}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
