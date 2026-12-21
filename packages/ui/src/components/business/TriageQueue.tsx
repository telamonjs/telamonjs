'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import type { StatusTone } from '../../types/dialog-header'
import { Button } from '../../ui/button'
import { Dialog, DialogContent, DialogTitle } from '../../ui/dialog'
import { EmptyState } from '../crud/empty-state'
import { cn } from '../../utils/cn'
import { STATUS_TONE_DOT } from '../../utils/color-presets'
import { getErrorMessage } from '../../utils/error-message'
import { isEditable } from '../../utils/is-editable'
import { wasToasted } from '../../utils/toasted-error'

/** One decision of the queue: a button and a single-key shortcut. */
export interface TriageAction<T> {
  id: string
  label: I18nText
  /**
   * One character, matched case-insensitively. `j`, `k`, `z` and `?` belong to the queue
   * (navigation, undo, help) and win over an action that uses them.
   */
  key: string
  /** Colors the dot on the action's button. */
  tone?: StatusTone
  /** Runs on the focused item. The item leaves the queue right away; a rejection brings it back. */
  onAct: (item: T) => Promise<void>
  /** Reverts `onAct`. Without it the decision cannot be undone. */
  undo?: (item: T) => Promise<void>
}

export interface TriageQueueProps<T> {
  items: readonly T[]
  getId: (item: T) => string
  /** The focused item, shown large. */
  renderItem: (item: T) => ReactNode
  /** Its row in the side list. Omit for no side list. */
  renderListItem?: (item: T) => ReactNode
  actions: readonly TriageAction<T>[]
  /** Shown when no items remain. Default: a localized empty state. */
  empty?: ReactNode
  /** Accessible name of the queue (several queues on one page). Default: "Triage queue". */
  label?: I18nText
  /**
   * The queue takes its parent's height (give the parent one) and the focused item the height
   * left under the counter and above the actions, so `renderItem` can fill it (`h-full`, or a
   * flex column). The item and the side list scroll on their own. Default: content height.
   */
  fill?: boolean
  /**
   * Focus the queue once its first items arrive, so the shortcuts work without a
   * click (a page whose main task is the queue). Never taken from a field the
   * user is typing in. Default: false.
   */
  autoFocus?: boolean
  className?: string
}

interface Decision<T> {
  item: T
  index: number
  action: TriageAction<T>
}

const kbd = 'rounded border border-border bg-muted px-1 font-mono text-[10px] text-muted-foreground'
const shortcut = (key: string) => key.toUpperCase()

/**
 * Keyboard-driven triage: one item in focus, one key per decision, undo of the last one.
 *
 * Keys are handled on the component root (it is focusable, and buttons inside it hand the focus
 * back), so several queues on a page never fight over the keyboard.
 */
export function TriageQueue<T>({
  items,
  getId,
  renderItem,
  renderListItem,
  actions,
  empty,
  label,
  fill = false,
  autoFocus = false,
  className,
}: TriageQueueProps<T>) {
  const t = useTelamonjsT()
  const text = useText()
  const rootRef = useRef<HTMLElement>(null)
  // Resolved locally: onAct in flight, or done while the parent has not refetched yet.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set())
  // Undone items the parent's `items` no longer lists, shown at their old index until it does.
  const [extras, setExtras] = useState<ReadonlyMap<string, { item: T; index: number }>>(new Map())
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const busyRef = useRef(new Set<string>()) // sync guard: two events in one tick see the same render
  const [focus, setFocus] = useState<{ id: string | null; index: number }>({ id: null, index: 0 })
  const [history, setHistory] = useState<readonly Decision<T>[]>([])
  const [announcement, setAnnouncement] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)

  // Reconcile a refetch: hidden ids and extras the parent dropped go, unless a promise is pending.
  const [seenItems, setSeenItems] = useState(items)
  if (seenItems !== items) {
    setSeenItems(items)
    const present = new Set(items.map(getId))
    setHidden(prev => new Set([...prev].filter(id => present.has(id) || busy.has(id))))
    setExtras(prev => new Map([...prev].filter(([id]) => !present.has(id) && busy.has(id))))
  }

  const ids = new Set(items.map(getId))
  const visible = items.filter(item => !hidden.has(getId(item)))
  for (const [id, e] of [...extras].sort((a, b) => a[1].index - b[1].index)) {
    if (!ids.has(id) && !hidden.has(id)) visible.splice(Math.min(e.index, visible.length), 0, e.item)
  }
  const found = focus.id === null ? -1 : visible.findIndex(item => getId(item) === focus.id)
  const index = found >= 0 ? found : Math.min(focus.index, visible.length - 1)
  const current = index >= 0 ? visible[index] : undefined

  const markBusy = (id: string, on: boolean) => {
    if (on) busyRef.current.add(id)
    else busyRef.current.delete(id)
    setBusy(new Set(busyRef.current))
  }
  const hide = (id: string) => {
    setHidden(prev => new Set(prev).add(id))
    setExtras(prev => {
      const next = new Map(prev)
      next.delete(id)
      return next
    })
  }
  const restore = (item: T, at: number) => {
    const id = getId(item)
    setHidden(prev => new Set([...prev].filter(h => h !== id)))
    setExtras(prev => new Map(prev).set(id, { item, index: at }))
  }
  const toastError = (err: unknown, fallback: 'actError' | 'undoError') => {
    if (!wasToasted(err)) toast.error(getErrorMessage(err) ?? t(`business.triage.${fallback}`))
  }

  const move = (delta: number) => {
    const next = visible[Math.max(0, Math.min(index + delta, visible.length - 1))]
    if (next) setFocus({ id: getId(next), index: visible.indexOf(next) })
  }

  const act = (action: TriageAction<T>) => {
    if (!current) return
    const id = getId(current)
    if (busyRef.current.has(id)) return
    const item = current
    const at = index
    const next = visible[at + 1] ?? visible[at - 1]
    const left = visible.length - 1
    markBusy(id, true)
    hide(id)
    setFocus({ id: next ? getId(next) : null, index: at })
    const acted = t('business.triage.acted', { action: text(action.label) ?? action.id, item: id })
    const now = next
      ? t('business.triage.position', { position: visible[at + 1] ? at + 1 : at, total: left })
      : t('business.triage.done')
    setAnnouncement(`${acted} ${now}`)
    Promise.resolve()
      .then(() => action.onAct(item))
      .then(
        () => {
          markBusy(id, false)
          if (action.undo) setHistory(h => [...h, { item, index: at, action }])
        },
        err => {
          markBusy(id, false)
          restore(item, at)
          setFocus({ id, index: at })
          toastError(err, 'actError')
        }
      )
  }

  const undoLast = () => {
    const last = history[history.length - 1]
    const undo = last?.action.undo
    if (!last || !undo) return
    const id = getId(last.item)
    if (busyRef.current.has(id)) return
    markBusy(id, true)
    setHistory(h => h.slice(0, -1))
    restore(last.item, last.index)
    setFocus({ id, index: last.index })
    setAnnouncement(t('business.triage.undone', { item: id }))
    Promise.resolve()
      .then(() => undo(last.item))
      .then(
        () => markBusy(id, false),
        err => {
          markBusy(id, false)
          hide(id)
          setFocus(f => (f.id === id ? { id: null, index: f.index } : f))
          toastError(err, 'undoError')
        }
      )
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.defaultPrevented || isEditable(e.target)) return
    if (helpOpen && e.key !== '?') return // the help dialog's keys bubble here through the portal
    const key = e.key.toLowerCase()
    const mod = e.ctrlKey || e.metaKey
    let handled = true
    if (mod && !e.altKey && !e.shiftKey && key === 'z') undoLast()
    else if (mod || e.altKey) handled = false
    else if (e.key === '?') setHelpOpen(open => !open)
    else if (e.shiftKey) handled = false
    else if (key === 'j' || e.key === 'ArrowDown') move(1)
    else if (key === 'k' || e.key === 'ArrowUp') move(-1)
    else if (key === 'z') undoLast()
    else {
      const action = actions.find(a => a.key.toLowerCase() === key)
      if (action) act(action)
      else handled = false
    }
    if (handled) e.preventDefault()
  }

  /** A click hands the focus back to the root, so the next key still reaches the queue. */
  const focusRoot = () => rootRef.current?.focus()

  // Once: the first time the queue has an item to work on
  const hasItem = current !== undefined
  const autoFocused = useRef(false)
  useEffect(() => {
    if (!autoFocus || !hasItem || autoFocused.current) return
    autoFocused.current = true
    if (!isEditable(document.activeElement)) rootRef.current?.focus({ preventScroll: true })
  }, [autoFocus, hasItem])

  const currentBusy = current !== undefined && busy.has(getId(current))
  const canUndo = history.length > 0

  const help: { keys: string; label: string }[] = [
    { keys: 'J / ↓', label: t('business.triage.next') },
    { keys: 'K / ↑', label: t('business.triage.previous') },
    ...actions.map(a => ({ keys: shortcut(a.key), label: text(a.label) ?? a.id })),
    { keys: 'Z / Ctrl+Z', label: t('business.triage.undoLast') },
    { keys: '?', label: t('business.triage.toggleHelp') },
  ]

  return (
    <section
      ref={rootRef}
      tabIndex={0}
      aria-label={text(label) ?? t('business.triage.label')}
      onKeyDown={onKeyDown}
      className={cn(
        'grid gap-4 rounded-lg outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        renderListItem && 'md:grid-cols-[16rem_minmax(0,1fr)]',
        // one row that takes the height; with a side list on mobile, the list on top and the item below
        fill &&
          cn(
            'h-full min-h-0',
            renderListItem ? 'grid-rows-[auto_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]' : 'grid-rows-[minmax(0,1fr)]'
          ),
        className
      )}
    >
      {renderListItem && (
        <ul
          aria-label={t('business.triage.list')}
          className={cn('flex flex-col gap-1', fill && 'max-h-48 min-h-0 overflow-y-auto md:max-h-none')}
        >
          {visible.map((item, i) => (
            <li key={getId(item)}>
              <button
                type='button'
                tabIndex={-1}
                aria-current={i === index ? 'true' : undefined}
                data-testid='triage-row'
                onClick={() => {
                  setFocus({ id: getId(item), index: i })
                  focusRoot()
                }}
                className={cn(
                  'w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
                  i === index && 'bg-accent text-accent-foreground'
                )}
              >
                {renderListItem(item)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={cn('flex min-w-0 flex-col gap-4', fill && 'min-h-0')}>
        <div className='flex items-center justify-between gap-2 text-sm text-muted-foreground'>
          {current ? (
            <span data-testid='triage-counter'>
              {t('business.triage.counter', { position: index + 1, total: visible.length })}
            </span>
          ) : (
            <span />
          )}
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              disabled={!canUndo}
              title={`${t('business.triage.undoLast')} (Z)`}
              aria-keyshortcuts='Z Control+Z Meta+Z'
              data-testid='triage-undo'
              onClick={() => {
                undoLast()
                focusRoot()
              }}
            >
              {t('business.triage.undo')}
              <kbd aria-hidden='true' className={kbd}>
                Z
              </kbd>
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              aria-label={t('business.triage.help')}
              aria-keyshortcuts='?'
              title={`${t('business.triage.help')} (?)`}
              onClick={() => setHelpOpen(true)}
            >
              <kbd aria-hidden='true' className={kbd}>
                ?
              </kbd>
            </Button>
          </div>
        </div>

        {current ? (
          <>
            <div
              className={cn(
                'rounded-lg border border-border bg-card p-4 text-card-foreground',
                fill && 'flex min-h-0 flex-1 flex-col overflow-auto'
              )}
            >
              {renderItem(current)}
            </div>
            <div className='flex flex-wrap gap-2'>
              {actions.map(a => {
                const name = text(a.label) ?? a.id
                return (
                  <Button
                    key={a.id}
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={currentBusy}
                    title={`${name} (${shortcut(a.key)})`}
                    aria-keyshortcuts={shortcut(a.key)}
                    data-testid={`triage-action-${a.id}`}
                    onClick={() => {
                      act(a)
                      focusRoot()
                    }}
                  >
                    {a.tone && (
                      <span aria-hidden='true' className={cn('h-2 w-2 rounded-full', STATUS_TONE_DOT[a.tone])} />
                    )}
                    {name}
                    <kbd aria-hidden='true' className={kbd}>
                      {shortcut(a.key)}
                    </kbd>
                  </Button>
                )
              })}
            </div>
          </>
        ) : (
          (empty ?? (
            <EmptyState
              title={t('business.triage.emptyTitle')}
              description={t('business.triage.emptyDescription')}
            />
          ))
        )}
      </div>

      <div role='status' aria-live='polite' className='sr-only'>
        {announcement}
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        {/* No DialogTrigger to restore focus to: hand it back to the root, or the next key lands on <body> */}
        <DialogContent
          onCloseAutoFocus={e => {
            e.preventDefault()
            focusRoot()
          }}
        >
          <DialogTitle>{t('business.triage.help')}</DialogTitle>
          <dl className='grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm'>
            {help.map((h, i) => (
              <div key={i} className='contents'>
                <dt>
                  <kbd className={kbd}>{h.keys}</kbd>
                </dt>
                <dd>{h.label}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </section>
  )
}
