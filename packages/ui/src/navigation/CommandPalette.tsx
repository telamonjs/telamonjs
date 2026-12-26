'use client'

import { useState, useEffect, useLayoutEffect, useCallback, useRef, type RefObject } from 'react'
import { Command, defaultFilter } from 'cmdk'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'
import { Search } from 'lucide-react'
import { cn } from '../utils'
import { fold } from '../utils/fold'
import { isOpenableUrl } from '../utils/openable-url'
import { useTelamonjsT, useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import type { IconComponent } from '../types/menu'
import { MenuBadge } from './MenuBadge'
import { displayShortcut, useIsMac } from './shortcut'
import { usePaletteSearch, type PaletteResults } from './use-palette-search'

export interface CommandPaletteItem {
  /**
   * Unique item ID
   */
  id: string

  /**
   * Display label
   */
  label: I18nText

  /**
   * A second, muted text under the label, cut when it does not fit. Not searched:
   * add to `keywords` what should be
   */
  description?: I18nText

  /**
   * Item type (for grouping)
   */
  type: 'navigation' | 'action' | 'search' | 'recent'

  /**
   * Heading of the item's group, instead of the one of its `type`. Groups keep
   * the order in which they first appear.
   */
  group?: I18nText

  /**
   * Icon component
   */
  icon?: IconComponent

  /**
   * Keyboard shortcut display
   */
  shortcut?: string

  /**
   * Short text at the end of the row, e.g. a count. In `AdminShell`, the menu item's `badge`
   */
  badge?: string

  /**
   * Color of `badge` (default: neutral)
   */
  badgeTone?: 'warning' | 'info'

  /**
   * More text a search finds the item by
   */
  keywords?: string[]

  /**
   * Action to execute when selected
   */
  onSelect?: () => void

  /**
   * Href for navigation items. Ctrl/Cmd+Enter, Ctrl/Cmd+click and a middle click
   * open it in another tab (http(s) and relative ones), without running `onSelect`.
   */
  href?: string

  /**
   * Is this item disabled?
   */
  disabled?: boolean
}

export interface CommandPaletteProps {
  /**
   * Command items to display
   */
  items: CommandPaletteItem[]

  /**
   * Ids or hrefs of the items in a first group, "Pinned", in this order; ids
   * with no item are skipped. The group is there only while nothing is typed, and
   * its items are not repeated below. The app stores each user's choice.
   */
  pinned?: string[]

  /**
   * Also search on the server (records): `load` gets the text, trimmed, 250 ms
   * after the last key and from `minLength` letters on (default 2), and a signal
   * aborted when the text changes. Its items show before the others, in their
   * groups and in the order received. An `href` navigates (with `onSelect` on the
   * palette, that is the app's job); an item's own `onSelect` runs instead. Needs
   * a `QueryClientProvider` above.
   */
  search?: {
    load: (query: string, signal: AbortSignal) => Promise<CommandPaletteItem[]>
    minLength?: number
  }

  /**
   * Callback when item is selected
   */
  onSelect?: (item: CommandPaletteItem) => void

  /**
   * Search placeholder text
   * @default t('shell.searchPlaceholder')
   */
  placeholder?: I18nText

  /**
   * Controlled open state
   */
  open?: boolean

  /**
   * Callback when open state changes
   */
  onOpenChange?: (open: boolean) => void

  /**
   * Enable keyboard shortcut (Cmd+K / Ctrl+K)
   * @default true
   */
  enableShortcut?: boolean

  /**
   * Shortcut key
   * @default 'k'
   */
  shortcutKey?: string

  /**
   * Additional CSS classes
   */
  className?: string
}

/** cmdk's scoring, accent-insensitive: only for the order, it takes loose letters ("sair" in "Safras e itens a receber"). */
const accentInsensitiveFilter = (
  value: string,
  search: string,
  keywords?: string[]
) => defaultFilter(fold(value), fold(search), keywords?.map(fold))

/** Not centered: the dialog would jump each time the number of options changes. The variables keep its animation in place. */
const NEAR_THE_TOP =
  'top-4 translate-y-0 sm:top-[10vh] data-[state=open]:![--tw-enter-translate-y:0px] data-[state=closed]:![--tw-exit-translate-y:0px]'

const kbd =
  'pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100'

/** An item ready to draw: its texts resolved, and a cmdk `value` no other option has. */
interface Option {
  item: CommandPaletteItem
  value: string
  label: string
  description: string | undefined
  heading: string
}

/** Opens the item's `href` in another tab; `false` when it has none that may be opened. */
function openInNewTab({ href }: CommandPaletteItem): boolean {
  if (!href || !isOpenableUrl(href)) return false
  window.open(href, '_blank', 'noopener')
  return true
}

/** Two groups may hold the same id: the repeated ones get a number, so that cmdk selects one option only. */
function uniqueValues(items: CommandPaletteItem[]): string[] {
  const seen = new Map<string, number>()
  return items.map(({ id }) => {
    const times = seen.get(id) ?? 0
    seen.set(id, times + 1)
    return times ? `${id}#${times}` : id
  })
}

type OptionGroup = [heading: string, options: Option[]]

function byHeading(options: Option[]): OptionGroup[] {
  const groups = new Map<string, Option[]>()
  for (const option of options) {
    const group = groups.get(option.heading)
    if (group) group.push(option)
    else groups.set(option.heading, [option])
  }
  return [...groups]
}

/**
 * The options that match `query`, best first, in their groups: each word of it is a piece of the
 * title, of the name of the group or of a keyword, accents and case aside. The group with the
 * best option comes first, whatever its type: Enter opens the closest title. On a
 * tie the types keep their order, so a screen goes ahead of an action.
 */
function matching(options: Option[], query: string) {
  const types = [...new Set(options.map(o => o.item.type))]
  const words = fold(query).split(/\s+/)
  const matches = ({ item, label, heading }: Option) => {
    const texts = [label, item.group ? heading : '', ...(item.keywords ?? [])].map(fold)
    return words.every(word => texts.some(text => text.includes(word)))
  }
  const rate = (name: string, o: Option) => accentInsensitiveFilter(name, query, o.item.keywords)
  // the name of its group finds an item too, alone or before the title ("sales orders")
  const scores = new Map(
    options.map(o => [
      o,
      Math.max(rate(o.label, o), o.item.group ? rate(`${o.heading} ${o.label}`, o) : 0),
    ])
  )
  const score = (o: Option) => scores.get(o) ?? 0
  const typeOrder = (o: Option) => types.indexOf(o.item.type)
  return byHeading(
    options
      .filter(matches)
      .sort((a, b) => score(b) - score(a) || typeOrder(a) - typeOrder(b))
  )
}

/**
 * CommandPalette - Cmd+K command palette
 *
 * Quick navigation and action execution, with search.
 *
 * @example
 * ```tsx
 * const items: CommandItem[] = [
 *   {
 *     id: 'dashboard',
 *     label: 'Dashboard',
 *     type: 'navigation',
 *     icon: Home,
 *     href: '/admin',
 *   },
 *   {
 *     id: 'new-user',
 *     label: 'Create New User',
 *     type: 'action',
 *     icon: UserPlus,
 *     onSelect: () => router.push('/admin/users/add'),
 *     shortcut: '⌘N',
 *   },
 * ]
 *
 * <CommandPalette
 *   items={items}
 *   onSelect={(item) => console.log('Selected:', item.label)}
 * />
 * ```
 */
export function CommandPalette({
  items,
  pinned,
  search,
  onSelect,
  placeholder,
  open: controlledOpen,
  onOpenChange,
  enableShortcut = true,
  shortcutKey = 'k',
  className,
}: CommandPaletteProps) {
  const t = useTelamonjsT()
  const text = useText()
  const [internalOpen, setInternalOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : internalOpen

  // Every opening starts from an empty query (adjusting state on prop change)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setQuery('')
  }

  const setOpen = useCallback(
    (value: boolean | ((prev: boolean) => boolean)) => {
      const nextValue = typeof value === 'function' ? value(open) : value

      if (isControlled) {
        onOpenChange?.(nextValue)
      } else {
        setInternalOpen(nextValue)
      }
    },
    [isControlled, onOpenChange, open]
  )

  // Keyboard shortcut (Cmd+K / Ctrl+K)
  useEffect(() => {
    if (!enableShortcut) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // any case: with Caps Lock on the key is "K"; with Shift the combination is the browser's
      if (e.key.toLowerCase() === shortcutKey.toLowerCase() && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault()
        setOpen((prevOpen: boolean) => !prevOpen)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [enableShortcut, shortcutKey, setOpen])

  // Handle item selection
  const handleSelect = useCallback(
    (item: CommandPaletteItem) => {
      // Execute item's onSelect if exists
      item.onSelect?.()

      // Call parent onSelect callback
      onSelect?.(item)

      // Close palette
      setOpen(false)
    },
    [onSelect, setOpen]
  )

  const list: PaletteListProps = {
    items,
    pinned,
    query,
    onQueryChange: setQuery,
    onChoose: handleSelect,
    placeholder: text(placeholder) ?? t('shell.searchPlaceholder'),
    inputRef,
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className={cn('overflow-hidden p-0 shadow-lg', NEAR_THE_TOP, className)}
        onOpenAutoFocus={e => {
          e.preventDefault()
          inputRef.current?.focus()
        }}
      >
        <DialogTitle className='sr-only'>
          {t('navigation.commandPaletteTitle')}
        </DialogTitle>
        {search ? (
          <SearchedPaletteList {...list} search={search} appNavigates={!!onSelect} />
        ) : (
          <PaletteList {...list} />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface PaletteListProps {
  items: CommandPaletteItem[]
  pinned?: string[]
  query: string
  onQueryChange: (query: string) => void
  onChoose: (item: CommandPaletteItem) => void
  placeholder: string
  inputRef: RefObject<HTMLInputElement | null>
  /** From the server: shown first, as they came */
  results?: PaletteResults
}

const selectedValue = (root: HTMLElement | null) =>
  root?.querySelector('[cmdk-item][aria-selected="true"]')?.getAttribute('data-value') ?? undefined

/** Holds the query hook apart: without `search` the palette needs no QueryClient. */
function SearchedPaletteList({
  search,
  appNavigates,
  ...list
}: PaletteListProps & { search: NonNullable<CommandPaletteProps['search']>; appNavigates: boolean }) {
  return <PaletteList {...list} results={usePaletteSearch(search, list.query, appNavigates)} />
}

/** The field, the options and the lines under them. */
function PaletteList({
  items,
  pinned = [],
  query,
  onQueryChange,
  onChoose,
  placeholder,
  inputRef,
  results,
}: PaletteListProps) {
  const t = useTelamonjsT()
  const text = useText()
  const isMac = useIsMac()

  const groupLabels: Record<string, string> = {
    navigation: t('navigation.navigationGroupLabel'),
    action: t('common.actions'),
    search: t('navigation.searchGroupLabel'),
    recent: t('shell.recent'),
  }

  const keys = [
    ['↑↓', t('navigation.keyChoose')],
    ['Enter', t('navigation.keyOpen')],
    [displayShortcut('Ctrl+Enter', isMac), t('navigation.keyNewTab')],
    ['Esc', t('navigation.keyClose')],
  ]

  // disabled items are not offered at all
  const local = items.filter(item => !item.disabled)
  const found = results?.items.filter(item => !item.disabled) ?? []
  // the results last: a screen keeps its value when they arrive
  const values = uniqueValues([...local, ...found])
  const all = [...local, ...found].map((item, i): Option => ({
    item,
    value: values[i]!,
    label: text(item.label) ?? '',
    description: text(item.description),
    heading: text(item.group) ?? groupLabels[item.type] ?? item.type,
  }))
  const options = all.slice(0, local.length)
  const pins = new Set(
    pinned.flatMap(key => options.find(o => o.item.id === key || o.item.href === key) ?? [])
  )
  const groups = query.trim()
    ? matching(options, query.trim())
    : byHeading([
        ...[...pins].map(o => ({
          ...o,
          heading: t('navigation.pinnedGroupLabel'),
          // out of its area, two "Overview" would look the same
          description: o.description ?? text(o.item.group),
        })),
        ...options.filter(o => !pins.has(o)),
      ])
  const foundGroups = byHeading(all.slice(local.length))

  // cmdk selects the first option when the text changes, not when results come in on top.
  // They become the first, unless the person already moved.
  const commandRef = useRef<HTMLDivElement>(null)
  const first = (foundGroups[0] ?? groups[0])?.[1][0]?.value
  const firstBefore = useRef(first)
  useLayoutEffect(() => {
    const before = firstBefore.current
    firstBefore.current = first
    if (first === before || selectedValue(commandRef.current) !== before) return
    inputRef.current?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
  }, [first, inputRef])

  const empty = groups.length === 0 && foundGroups.length === 0
  const status =
    results?.status === 'searching'
      ? t('navigation.searching')
      : results?.status === 'failed'
        ? t('navigation.searchFailed')
        : empty
          ? t('shell.noResults')
          : ''

  const renderGroup = ([heading, groupOptions]: OptionGroup) => (
    <Command.Group key={heading} heading={heading}>
      {groupOptions.map(({ item, value, label, description }) => {
        const Icon = item.icon

        return (
          <Command.Item
            key={value}
            value={value}
            onSelect={() => onChoose(item)}
            onClickCapture={e => {
              if ((e.ctrlKey || e.metaKey) && openInNewTab(item)) e.stopPropagation()
            }}
            // no autoscroll on a middle click
            onMouseDown={e => e.button === 1 && e.preventDefault()}
            onAuxClick={e => {
              if (e.button === 1 && !openInNewTab(item)) onChoose(item)
            }}
            className='flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground'
          >
            {Icon && <Icon className='h-4 w-4' />}
            <span className='min-w-0 flex-1'>
              {label}
              {description && <> <span className='block truncate text-xs text-muted-foreground'>{description}</span></>}
            </span>
            {/* the space keeps title and badge apart in the option's name */}
            {item.badge && <> <MenuBadge badge={item.badge} badgeTone={item.badgeTone} /></>}
            {item.shortcut && (
              <kbd className={kbd}>
                {displayShortcut(item.shortcut, isMac)}
              </kbd>
            )}
          </Command.Item>
        )
      })}
    </Command.Group>
  )

  return (
    <Command
      ref={commandRef}
      // filtered and ordered here: cmdk would score by `value`, which is the id
      shouldFilter={false}
      onKeyDown={e => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return
        const value = selectedValue(e.currentTarget)
        const option = all.find(o => o.value === value)
        // prevented, cmdk does not select it
        if (option && openInNewTab(option.item)) e.preventDefault()
      }}
      className='[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5'
    >
      <div className='flex items-center border-b px-3'>
        <Search className='mr-2 h-4 w-4 shrink-0 opacity-50' />
        <Command.Input
          ref={inputRef}
          value={query}
          onValueChange={onQueryChange}
          className='flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none ring-0 focus:ring-0 focus:outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50'
          placeholder={placeholder}
        />
      </div>

      <Command.List className='max-h-[min(400px,60dvh)] overflow-y-auto overflow-x-hidden'>
        {foundGroups.map(renderGroup)}
        {groups.map(renderGroup)}
      </Command.List>

      <div
        role='status'
        className={cn(
          status && (empty ? 'py-6 text-center text-sm' : 'border-t px-3 py-2 text-xs text-muted-foreground')
        )}
      >
        {status}
      </div>

      <div
        data-testid='command-palette-keys'
        aria-hidden='true'
        className='hidden flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2 text-xs text-muted-foreground sm:flex'
      >
        {keys.map(([key, does]) => (
          <span key={key} className='inline-flex items-center gap-1.5'>
            <kbd className={kbd}>{key}</kbd> {does}
          </span>
        ))}
      </div>
    </Command>
  )
}
