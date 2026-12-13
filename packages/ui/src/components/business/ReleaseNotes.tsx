'use client'

import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { X } from 'lucide-react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import type { I18nText } from '../../i18n/msg'
import type { StatusTone } from '../../types/dialog-header'
import { Button } from '../../ui/button'
import { StatusBadge } from '../base/StatusBadge'
import { cn } from '../../utils/cn'

export type ReleaseNoteKind = 'new' | 'improved' | 'fixed'

/** One entry of an app's release notes. */
export interface ReleaseNoteItem {
  id: string
  /** The release day (date-only: `YYYY-MM-DD`, or a Date/ISO string read as a UTC day). */
  date: Date | string
  kind: ReleaseNoteKind
  title: I18nText
  body?: ReactNode
  /** Where to read more: the title becomes a link. */
  href?: string
}

const KIND_TONE: Record<ReleaseNoteKind, StatusTone> = { new: 'success', improved: 'info', fixed: 'neutral' }

const time = (v: Date | string | undefined) => (v === undefined ? NaN : (v instanceof Date ? v : new Date(v)).getTime())

/** Newer than `seenAt`; with no `seenAt`, nothing was seen yet. */
const isUnseen = (item: ReleaseNoteItem, seenAt: Date | string | undefined) =>
  seenAt === undefined || time(item.date) > time(seenAt)

/** Valid items, newest first (stable for the same day). */
const newestFirst = (items: readonly ReleaseNoteItem[]) =>
  items.filter(i => !Number.isNaN(time(i.date))).sort((a, b) => time(b.date) - time(a.date))

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

/** An open modal or dialog (Radix Dialog/Sheet/AlertDialog, native `<dialog open>`, `aria-modal`). */
const OPEN_DIALOG =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [aria-modal="true"], dialog[open]'

function subscribeDom(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-state', 'open', 'aria-modal', 'role'],
  })
  return () => observer.disconnect()
}
const dialogOpenNow = () => document.querySelector(OPEN_DIALOG) !== null
// On the server (and in the hydration render) count a dialog as open, so nothing renders there.
const dialogOpenOnServer = () => true

/** Whether a dialog is open anywhere on the page, kept current by a MutationObserver. */
function useDialogOpen(): boolean {
  return useSyncExternalStore(subscribeDom, dialogOpenNow, dialogOpenOnServer)
}

function readFlag(key: string): boolean {
  try {
    return sessionStorage.getItem(key) !== null
  } catch {
    return false // storage unavailable: show it, at most once per mount
  }
}
function writeFlag(key: string) {
  try {
    sessionStorage.setItem(key, '1')
  } catch {
    // storage unavailable: the mount's own state still keeps it closed
  }
}

/** sessionStorage key that marks the toast as shown in this browser session. */
const RELEASE_NOTES_TOAST_KEY = 'telamonjs-release-notes-toast'

export interface ReleaseNotesToastProps {
  items: readonly ReleaseNoteItem[]
  /** When the user last saw the notes; items dated after it are unseen. Omitted: all are unseen. */
  seenAt?: Date | string
  /** The open button: show the notes (and usually move `seenAt`). */
  onOpen: () => void
  /** "Later", the X and Esc: the user saw the notice. */
  onDismiss: () => void
  /** sessionStorage key of "already shown in this session". Default: `'telamonjs-release-notes-toast'`. */
  storageKey?: string
  /**
   * Milliseconds after mount before it may show, so it never pops over the first paint or over a
   * dialog the page opens on load (dialogs mount a few renders late). Default: 1000.
   */
  delay?: number
  className?: string
}

/**
 * A small non-modal notice in the bottom corner when there are unseen release notes. It waits
 * while any dialog is open, shows at most once per browser session, and closes with Esc.
 */
export function ReleaseNotesToast({
  items,
  seenAt,
  onOpen,
  onDismiss,
  storageKey = RELEASE_NOTES_TOAST_KEY,
  delay = 1000,
  className,
}: ReleaseNotesToastProps) {
  const t = useTelamonjsT()
  const text = useText()
  const titleId = useId()
  const dialogOpen = useDialogOpen()
  // undefined until `delay` after mount: sessionStorage is read on the client only
  const [allowed, setAllowed] = useState<boolean>()
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    const id = setTimeout(() => setAllowed(!readFlag(storageKey)), delay)
    return () => clearTimeout(id)
  }, [storageKey, delay])

  const unseen = newestFirst(items).filter(i => isUnseen(i, seenAt))
  const visible = allowed === true && !closed && unseen.length > 0 && !dialogOpen

  useEffect(() => {
    if (visible) writeFlag(storageKey)
  }, [visible, storageKey])

  useEffect(() => {
    if (!visible) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      setClosed(true)
      onDismiss()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [visible, onDismiss])

  if (!visible) return null

  const dismiss = () => {
    setClosed(true)
    onDismiss()
  }
  const latest = unseen[0]

  return createPortal(
    <section
      aria-labelledby={titleId}
      aria-live='polite'
      data-testid='release-notes-toast'
      className={cn(
        'fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-lg',
        className
      )}
    >
      <div className='flex items-start justify-between gap-2'>
        <h2 id={titleId} className='text-sm font-semibold'>
          {t('business.releaseNotes.toastTitle')}
        </h2>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='-mr-2 -mt-2 h-7 w-7'
          aria-label={t('common.close')}
          onClick={dismiss}
        >
          <X aria-hidden='true' className='h-4 w-4' />
        </Button>
      </div>
      <p className='mt-1 text-sm text-muted-foreground'>
        {t('business.releaseNotes.toastCount', { count: unseen.length })}
      </p>
      {latest && <p className='mt-2 text-sm font-medium'>{text(latest.title)}</p>}
      <div className='mt-3 flex justify-end gap-2'>
        <Button type='button' variant='ghost' size='sm' data-testid='release-notes-later' onClick={dismiss}>
          {t('business.releaseNotes.later')}
        </Button>
        <Button
          type='button'
          size='sm'
          data-testid='release-notes-open'
          onClick={() => {
            setClosed(true)
            onOpen()
          }}
        >
          {t('business.releaseNotes.open')}
        </Button>
      </div>
    </section>,
    document.body
  )
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export interface ReleaseNotesListProps {
  items: readonly ReleaseNoteItem[]
  /** When the user last saw the notes; items dated after it get a "New" badge. Omitted: all do. */
  seenAt?: Date | string
  /** Accessible name of the list. Default: "Release notes". */
  label?: I18nText
  /** Shown with no items. Default: a localized line. */
  empty?: ReactNode
  className?: string
}

/** Release notes grouped by day (newest first), a badge per kind and "New" on unseen entries. */
export function ReleaseNotesList({ items, seenAt, label, empty, className }: ReleaseNotesListProps) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const uid = useId()

  // Group by civil day (UTC), the same day civilDate prints: no time-zone shift.
  const groups: { day: string; items: ReleaseNoteItem[] }[] = []
  for (const item of newestFirst(items)) {
    const day = new Date(time(item.date)).toISOString().slice(0, 10)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.items.push(item)
    else groups.push({ day, items: [item] })
  }

  return (
    <section aria-label={text(label) ?? t('business.releaseNotes.listLabel')} className={cn('space-y-6', className)}>
      {groups.length === 0 &&
        (empty ?? <p className='text-sm text-muted-foreground'>{t('business.releaseNotes.empty')}</p>)}
      {groups.map(group => (
        <section key={group.day} aria-labelledby={`${uid}-${group.day}`} className='space-y-2'>
          <h3 id={`${uid}-${group.day}`} className='text-sm font-semibold text-muted-foreground'>
            <time dateTime={group.day}>{format.civilDate(group.day, 'long')}</time>
          </h3>
          <ul className='space-y-3'>
            {group.items.map(item => {
              const title = text(item.title)
              return (
                <li key={item.id} data-testid={`release-note-${item.id}`} className='space-y-1'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <StatusBadge tone={KIND_TONE[item.kind]} label={t(`business.releaseNotes.kind.${item.kind}`)} />
                    {isUnseen(item, seenAt) && <StatusBadge tone='warning' label={t('business.releaseNotes.unseen')} />}
                    {item.href ? (
                      <Link href={item.href} className='font-medium text-foreground underline-offset-4 hover:underline'>
                        {title}
                      </Link>
                    ) : (
                      <span className='font-medium text-foreground'>{title}</span>
                    )}
                  </div>
                  {item.body && <div className='text-sm text-muted-foreground'>{item.body}</div>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </section>
  )
}
