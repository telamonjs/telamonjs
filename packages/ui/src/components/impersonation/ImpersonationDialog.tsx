'use client'

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, Loader2, Search } from 'lucide-react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import { DialogFrame } from '../dialog/DialogFrame'
import { DialogHeaderContent } from '../dialog/DialogHeaderContent'
import type { DialogSize } from '../../utils/spacing'
import { useDebounce } from '../../hooks/use-debounce'
import { useTelamonjsT } from '../../i18n/use-t'
import { cn } from '../../utils'

export interface ImpersonationUserOption {
  /** Identifier sent to `onConfirm`. */
  id: string
  /** Main label (user name). */
  label: string
  /** Optional secondary line (email, role, company...). */
  description?: string
  /** Prevents selecting this user. */
  disabled?: boolean
}

export interface ImpersonationConfirmResult {
  ok: boolean
  /** Error message shown in the dialog when `ok` is `false`. */
  message?: string
}

export interface ImpersonationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Searches for candidate users. Called with the already-debounced term
   * (and with an empty string on open, for the initial listing). Rejections
   * become an error state in the dialog — no need to handle it outside.
   */
  searchUsers: (term: string) => Promise<ImpersonationUserOption[]>
  /**
   * Triggers the impersonation. `{ ok: true }` closes the dialog; `{ ok: false }`
   * keeps it open and shows `message`.
   */
  onConfirm: (userId: string) => Promise<ImpersonationConfirmResult>
  title?: string
  description?: string
  searchPlaceholder?: string
  emptyMessage?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Search debounce delay, in ms. */
  debounceMs?: number
  className?: string
  /** Header icon, a Lucide name like the dialogs' `headerConfig.icon`. Default: `'UserCog'`. */
  icon?: string
  /**
   * App-defined id of the help topic, handed to the `DialogDefaultsProvider`
   * `headerActions` as `ctx.helpKey`.
   */
  helpKey?: string
  /** Dialog width preset (`DialogFrame` sizes). Default: `'sm'`. */
  size?: DialogSize
}

/**
 * ImpersonationDialog — generic user picker to start an impersonation.
 *
 * Each consumer app kept an almost identical copy of this dialog (debounced
 * search → list → confirm); the only thing that varied was where the users
 * came from and which action was triggered. Both are injected (`searchUsers`,
 * `onConfirm`), so the component has no knowledge of any app's API,
 * react-query, or server action.
 *
 * The list is built from native `<button>`s with `aria-pressed` instead of
 * `Command` (cmdk): filtering here is server-side (`shouldFilter={false}` in
 * every app copy), so cmdk would only add weight without delivering anything.
 *
 * @example
 * ```tsx
 * <ImpersonationDialog
 *   open={open}
 *   onOpenChange={setOpen}
 *   searchUsers={async term => (await api.listUsers({ search: term })).map(toOption)}
 *   onConfirm={async id => {
 *     const r = await impersonateUser(id)
 *     return { ok: r.success, message: r.message }
 *   }}
 * />
 * ```
 */
export function ImpersonationDialog({
  open,
  onOpenChange,
  searchUsers,
  onConfirm,
  title,
  description,
  searchPlaceholder,
  emptyMessage,
  confirmLabel,
  cancelLabel,
  debounceMs = 300,
  className,
  icon = 'UserCog',
  helpKey,
  size = 'sm',
}: ImpersonationDialogProps) {
  const t = useTelamonjsT()
  const resolvedTitle = title ?? t('impersonation.title')
  const resolvedDescription = description ?? t('impersonation.description')
  const resolvedSearchPlaceholder =
    searchPlaceholder ?? t('impersonation.searchPlaceholder')
  const resolvedEmptyMessage = emptyMessage ?? t('impersonation.emptyMessage')
  const resolvedConfirmLabel = confirmLabel ?? t('impersonation.confirmLabel')
  const resolvedCancelLabel = cancelLabel ?? t('common.cancel')
  const searchInputId = useId()
  const [term, setTerm] = useState('')
  const [options, setOptions] = useState<ImpersonationUserOption[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const debouncedTerm = useDebounce(term, debounceMs)

  // Callbacks are kept in a ref: consumers pass an inline arrow, and an
  // unstable dependency in the effect below would turn into an infinite
  // search loop. Synced in an effect (not during render) so the refs stay
  // read-only during render, per the rules of React.
  const searchUsersRef = useRef(searchUsers)
  const onConfirmRef = useRef(onConfirm)
  useEffect(() => {
    searchUsersRef.current = searchUsers
    onConfirmRef.current = onConfirm
  })

  // Reset on close — the dialog shouldn't reopen with a stale selection/error
  // (React "adjusting state when a prop changes" pattern — avoids an effect).
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (!open) {
      setTerm('')
      setOptions([])
      setSelectedId(null)
      setSearchError(null)
      setConfirmError(null)
    }
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false

    async function search() {
      setIsSearching(true)
      setSearchError(null)
      try {
        const result = await searchUsersRef.current(debouncedTerm)
        if (cancelled) return
        setOptions(result ?? [])
      } catch {
        if (cancelled) return
        setOptions([])
        setSearchError(t('impersonation.searchError'))
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }
    search()

    return () => {
      cancelled = true
    }
  }, [open, debouncedTerm, t])

  const handleConfirm = useCallback(async () => {
    if (!selectedId || isConfirming) return

    setIsConfirming(true)
    setConfirmError(null)
    try {
      const result = await onConfirmRef.current(selectedId)
      if (result?.ok) {
        onOpenChange(false)
        return
      }
      setConfirmError(result?.message || t('impersonation.confirmError'))
    } catch (error) {
      setConfirmError(
        error instanceof Error ? error.message : t('impersonation.confirmError')
      )
    } finally {
      setIsConfirming(false)
    }
  }, [selectedId, isConfirming, onOpenChange, t])

  const showEmpty = !isSearching && !searchError && options.length === 0
  const listRef = useRef<HTMLUListElement>(null)
  const selected = options.find(o => o.id === selectedId)

  /** ↑/↓ from the search box or an option: focus and select the next enabled option. */
  const moveSelection = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []
    )
    if (buttons.length === 0) return
    event.preventDefault()
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      at === -1
        ? event.key === 'ArrowDown' ? 0 : buttons.length - 1
        : Math.min(Math.max(at + (event.key === 'ArrowDown' ? 1 : -1), 0), buttons.length - 1)
    buttons[next]!.focus()
    setSelectedId(buttons[next]!.dataset.optionId ?? null)
  }

  const footer = (
    <div className='flex w-full min-w-0 items-center gap-3'>
      <span
        data-testid='impersonation-dialog-selected'
        aria-live='polite'
        className='min-w-0 flex-1 truncate text-sm text-muted-foreground'
      >
        {selected?.label}
      </span>
      <Button
        type='button'
        variant='outline'
        data-testid='impersonation-dialog-cancel'
        onClick={() => onOpenChange(false)}
        disabled={isConfirming}
      >
        {resolvedCancelLabel}
      </Button>
      <Button
        type='button'
        data-testid='impersonation-dialog-confirm'
        onClick={handleConfirm}
        disabled={!selectedId || isConfirming}
      >
        {isConfirming && <Loader2 aria-hidden='true' className='mr-2 h-4 w-4 animate-spin' />}
        {isConfirming ? t('impersonation.confirming') : resolvedConfirmLabel}
      </Button>
    </div>
  )

  return (
    <DialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={resolvedTitle}
      size={size}
      helpKey={helpKey}
      // a fixed height, so the list (not the dialog) takes what is left and scrolls
      className={cn('md:h-[min(40rem,90vh)]', className)}
      renderHeader={() => (
        <DialogHeaderContent
          item={null}
          mode='create'
          config={{
            icon,
            iconColor: 'blue',
            title: resolvedTitle,
            // the whole explanation, wrapped (the header truncates a subtitle by default)
            subtitle: <span className='whitespace-normal'>{resolvedDescription}</span>,
            helpKey,
          }}
        />
      )}
      footer={footer}
    >
      {/* min-w-0 down the chain: a long label truncates instead of widening the frame */}
      <div
        data-testid='impersonation-dialog-body'
        className='flex min-h-0 min-w-0 flex-1 flex-col gap-2 py-4 md:px-6'
      >
        <Label htmlFor={searchInputId}>{t('impersonation.userLabel')}</Label>
        <div className='relative shrink-0'>
          <Search
            aria-hidden='true'
            className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground'
          />
          <Input
            id={searchInputId}
            type='search'
            className='pl-9'
            placeholder={resolvedSearchPlaceholder}
            value={term}
            onChange={event => setTerm(event.target.value)}
            onKeyDown={moveSelection}
            disabled={isConfirming}
          />
        </div>

        <div
          data-testid='impersonation-dialog-list'
          className='min-h-0 min-w-0 flex-1 overflow-y-auto rounded-md border'
        >
          {isSearching && (
            <p
              role='status'
              className='flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground'
            >
              <Loader2 aria-hidden='true' className='h-4 w-4 animate-spin' />
              {t('impersonation.searching')}
            </p>
          )}

          {searchError && (
            <p role='alert' className='py-6 text-center text-sm text-red-700 dark:text-red-400'>
              {searchError}
            </p>
          )}

          {showEmpty && (
            <p role='status' className='py-6 text-center text-sm text-muted-foreground'>
              {resolvedEmptyMessage}
            </p>
          )}

          {!isSearching && !searchError && options.length > 0 && (
            <ul ref={listRef} className='min-w-0 space-y-0.5 p-1' onKeyDown={moveSelection}>
              {options.map(option => {
                const isSelected = option.id === selectedId
                return (
                  <li key={option.id} className='min-w-0'>
                    <button
                      type='button'
                      data-testid={`impersonation-option-${option.id}`}
                      data-option-id={option.id}
                      aria-pressed={isSelected}
                      disabled={option.disabled || isConfirming}
                      onClick={() => setSelectedId(option.id)}
                      onKeyDown={event => {
                        // Enter on the chosen user confirms; on another one, the click selects it
                        if (event.key === 'Enter' && isSelected) {
                          event.preventDefault()
                          void handleConfirm()
                        }
                      }}
                      className={cn(
                        'flex w-full min-w-0 items-center gap-3 rounded-md px-3 py-2 text-left text-sm',
                        'hover:bg-accent hover:text-accent-foreground',
                        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        'disabled:pointer-events-none disabled:opacity-50',
                        isSelected && 'bg-primary/10 text-foreground ring-1 ring-primary/40'
                      )}
                    >
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate font-medium'>{option.label}</span>
                        {option.description && (
                          <span className='block truncate text-xs text-muted-foreground'>
                            {option.description}
                          </span>
                        )}
                      </span>
                      <Check
                        aria-hidden='true'
                        className={cn(
                          'h-4 w-4 shrink-0 text-primary',
                          isSelected ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {confirmError && (
          <p role='alert' className='shrink-0 text-sm text-red-700 dark:text-red-400'>
            {confirmError}
          </p>
        )}
      </div>
    </DialogFrame>
  )
}
