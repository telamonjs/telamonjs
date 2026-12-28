'use client'

import * as React from 'react'
import { Check, ChevronDown, Filter, LoaderIcon, Search } from 'lucide-react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { useHoverPopover } from '../../hooks/use-hover-popover'
import { useFormat } from '../../i18n/use-format'
import type { I18nText } from '../../i18n/msg'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { cn } from '../../utils'
import { fold } from '../../utils/fold'

export interface FilterSelectOption {
  value: string
  /** Literal or `msg()` (I18nText) */
  label: I18nText
  /** Dot color class (e.g. 'bg-green-500') */
  dot?: string
  /** Shown right-aligned in the menu (e.g. how many rows match) */
  count?: number
}

/** From how many options on a `searchable` select shows its search field */
const SEARCH_FROM = 11
/** Letters typed within this time are one word (type-ahead) */
const TYPE_AHEAD_MS = 500
/** Every select answers to it: on the trigger, or right inside it when that has the filter's own */
const SHARED_TEST_ID = 'toolbar-filter-select-trigger'

/**
 * `TabToolbar.FilterSelect`: a button that opens (on hover too) a `listbox`. Not a Radix
 * Select (modal, no hover, no search) nor cmdk (its `aria-selected` is the highlighted
 * item, not the chosen one, and it needs an input to be driven).
 */
export function TabToolbarFilterSelect({
  options,
  value,
  onChange,
  label,
  className,
  helpTarget,
  filterKey,
  note,
  filterIcon = true,
  searchable = false,
  loading = false,
  error = false,
  onRetry,
  onOpenChange,
}: {
  options: FilterSelectOption[]
  value: string
  onChange: (value: string) => void
  label?: I18nText
  className?: string
  /** Renders `data-help-target`: a help step's "Show on screen" can point here. */
  helpTarget?: string
  /** Which filter it is: the trigger's test id becomes `filter-select-trigger-<key>` */
  filterKey?: string
  /** A short text after the value, on the trigger */
  note?: I18nText
  /** `false`: no funnel before the `label` (without a label it stays, to say what the button is) */
  filterIcon?: boolean
  /** A search field over the options once there are more than 10 (accents and case ignored) */
  searchable?: boolean
  /** The rest of `options` is on its way: said in the menu and on the trigger */
  loading?: boolean
  /** The rest of `options` failed to load: said in the menu, with a retry when there is `onRetry` */
  error?: boolean
  onRetry?: () => void
  /** Told when the menu opens and closes, e.g. to load the options on the first opening */
  onOpenChange?: (open: boolean) => void
}) {
  const t = useTelamonjsT()
  const text = useText()
  const format = useFormat()
  const listId = React.useId()
  const listRef = React.useRef<HTMLDivElement>(null)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const typed = React.useRef({ word: '', at: -Infinity })
  const [search, setSearch] = React.useState('')
  const { open, setOpen, triggerProps, contentProps } = useHoverPopover({
    onOpenChange: next => {
      if (!next) setSearch('')
      onOpenChange?.(next)
    },
    // someone is typing: the pointer may rest anywhere
    keepOpen: () => search !== '',
  })

  // First option is "all" — used as reset value
  const allOption = options[0]
  const selectedOption = options.slice(1).find(opt => opt.value === value)
  // `||`: status buttons may leave the neutral option's label empty (it is not
  // drawn there), and it has to read as something once they collapse into this
  const allLabel = text(allOption?.label) || t('list.all')
  const labelOf = (opt: FilterSelectOption) => (opt === allOption ? allLabel : (text(opt.label) ?? ''))
  const displayLabel = selectedOption ? labelOf(selectedOption) : allLabel
  const name = text(label)
  const noteText = text(note)
  const active = selectedOption ?? allOption
  const hasSearch = searchable && options.length >= SEARCH_FROM
  const shown = search
    ? options.filter(opt => fold(labelOf(opt)).includes(fold(search.trim())))
    : options
  // The one Tab stops at: the selected option, else the first one shown
  const tabStop = active && shown.includes(active) ? active : shown[0]

  const items = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])
  const focusSelected = () => {
    const list = listRef.current
    const item = items().find(el => el.tabIndex === 0)
    if (!list || !item) return
    // the menu is not in place yet when it opens: the browser's own scroll would move the page
    item.focus({ preventScroll: true })
    list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2
  }

  // The options (or an error) changed under an open menu: the focus goes to what is selected
  // now, unless it is in the search or outside. `body`: it was on a button that went away.
  React.useEffect(() => {
    const el = document.activeElement
    if (el === document.body || listRef.current?.contains(el)) focusSelected()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focusSelected reads the DOM: only the arrival matters
  }, [loading, error])

  const pick = (opt: FilterSelectOption) => {
    if (opt.value !== value) onChange(opt.value)
    setOpen(false)
  }

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const all = items()
    const at = all.indexOf(e.target as HTMLElement)
    const typing = !hasSearch && e.timeStamp - typed.current.at < TYPE_AHEAD_MS
    if (e.key === 'ArrowUp' && at === 0) searchRef.current?.focus()
    else if (e.key === 'ArrowUp') all[at - 1]?.focus()
    else if (e.key === 'ArrowDown') all[at + 1]?.focus()
    else if (e.key === 'Home') all[0]?.focus()
    else if (e.key === 'End') all[all.length - 1]?.focus()
    else if (e.key === 'Enter' || (e.key === ' ' && !typing)) {
      if (shown[at]) pick(shown[at])
    } else if (e.key.length === 1) {
      // the letter itself lands in the field, focused before it is typed
      if (hasSearch) return searchRef.current?.focus()
      const word = (typing ? typed.current.word : '') + fold(e.key)
      typed.current = { word, at: e.timeStamp }
      // one letter, or the same one again: the next option that starts with it
      const next = [...word].every(c => c === word[0])
      const from = next ? at + 1 : at
      const start = next ? word[0] : word
      const order = [...shown.slice(from), ...shown.slice(0, from)]
      const found = order.find(opt => fold(labelOf(opt)).startsWith(start))
      if (found) all[shown.indexOf(found)]?.focus()
    } else return
    e.preventDefault()
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild {...triggerProps}>
        <Button
          variant='outline'
          size='sm'
          className={cn('h-10 md:h-8 text-xs shrink-0', selectedOption && 'font-semibold', className)}
          data-testid={filterKey ? `filter-select-trigger-${filterKey}` : SHARED_TEST_ID}
          data-help-target={helpTarget}
          aria-busy={loading || undefined}
          aria-haspopup='listbox'
          aria-controls={open ? listId : undefined}
          aria-label={name ? `${name}: ${displayLabel}${noteText ? `, ${noteText}` : ''}` : undefined}
          onKeyDown={e => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
            e.preventDefault()
            if (open) focusSelected()
            else setOpen(true)
          }}
        >
          <span
            className='inline-flex min-w-0 items-center gap-1.5'
            data-testid={filterKey ? SHARED_TEST_ID : undefined}
          >
            {loading ? (
              <LoaderIcon className='h-3 w-3 animate-spin text-muted-foreground' />
            ) : (
              (filterIcon || !name) && <Filter className='h-3 w-3 text-muted-foreground' />
            )}
            {name && <span className='text-muted-foreground'>{name}:</span>}
            {selectedOption?.dot && (
              <span className={cn('h-2 w-2 rounded-full shrink-0', selectedOption.dot)} />
            )}
            <span className={cn(searchable && 'max-w-48 truncate')}>{displayLabel}</span>
            {noteText && <span className='font-semibold'>· {noteText}</span>}
            <ChevronDown className='h-3 w-3 text-muted-foreground' />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        // the list inside is the popup, not a dialog
        role={undefined}
        className={cn(
          'flex max-h-[min(24rem,var(--radix-popover-content-available-height,24rem))] w-auto min-w-[160px] flex-col p-1',
          searchable && 'max-w-[min(20rem,90vw)]',
          // filtering must not change the width
          hasSearch && 'w-72'
        )}
        {...contentProps}
        onOpenAutoFocus={e => {
          e.preventDefault()
          // a pointer passing over the trigger must not take the field someone types in
          if (document.activeElement?.matches('input, textarea, [contenteditable="true"]')) return
          focusSelected()
        }}
        onCloseAutoFocus={e => {
          // back to the trigger, unless the focus already is somewhere else
          if (document.activeElement !== document.body) e.preventDefault()
        }}
      >
        {hasSearch && (
          <div className='relative mb-1 shrink-0'>
            <Search className='absolute left-2 top-3 h-3.5 w-3.5 text-muted-foreground md:top-2' />
            <Input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'ArrowDown') items()[0]?.focus()
                else if (e.key === 'Enter' && search && shown[0]) pick(shown[0])
                else return
                e.preventDefault()
              }}
              placeholder={t('business.selector.searchPlaceholder')}
              aria-label={t('business.selector.searchAria')}
              aria-controls={listId}
              className='h-10 pl-7 text-base focus-visible:ring-1 focus-visible:ring-offset-0 md:h-8 md:text-xs'
              data-testid='filter-select-search'
            />
          </div>
        )}
        <div
          ref={listRef}
          id={listId}
          role='listbox'
          aria-label={name || allLabel}
          onKeyDown={handleListKeyDown}
          className='relative min-h-0 overflow-y-auto'
        >
          {shown.map(opt => {
            const isActive = opt === active
            return (
              <div
                key={opt.value}
                role='option'
                aria-selected={isActive}
                tabIndex={opt === tabStop ? 0 : -1}
                // a click on the selected option turns the filter off; Enter keeps it
                onClick={() => pick(isActive ? allOption : opt)}
                className={cn(
                  'flex w-full cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-xs outline-none transition-colors max-md:min-h-10',
                  'hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground',
                  'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  isActive && 'bg-accent/50 font-medium'
                )}
                data-testid={`filter-select-option-${opt.value}`}
              >
                <span className={cn('h-2 w-2 shrink-0 rounded-full', opt.dot)} />
                <span className='min-w-0 flex-1 text-left [overflow-wrap:anywhere]'>{labelOf(opt)}</span>
                {opt.count !== undefined && (
                  <span className='text-[10px] font-semibold text-muted-foreground tabular-nums'>
                    {format.number(opt.count)}
                  </span>
                )}
                {isActive ? <Check className='h-3 w-3 shrink-0' /> : <span className='w-3 shrink-0' />}
              </div>
            )
          })}
        </div>
        {search && shown.length === 0 && (
          <p role='status' className='px-2 py-3 text-center text-xs text-muted-foreground'>
            {t('business.selector.noOptions')}
          </p>
        )}
        {loading && (
          <p role='status' className='flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground'>
            <LoaderIcon className='h-3 w-3 animate-spin' />
            {t('common.loading')}
          </p>
        )}
        {error && !loading && (
          <div role='alert' className='flex items-center justify-between gap-2 px-2 py-1.5 text-xs text-red-600 dark:text-red-400'>
            {t('business.selector.loadError')}
            {onRetry && (
              <Button
                variant='outline'
                size='sm'
                className='h-10 md:h-7 text-xs text-foreground'
                onClick={onRetry}
                data-testid='filter-select-retry'
              >
                {t('common.retry')}
              </Button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
