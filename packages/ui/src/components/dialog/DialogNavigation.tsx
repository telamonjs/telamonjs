'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react'
import { useTelamonjsT } from '../../i18n/use-t'
import { Button } from '../../ui/button'
import { cn } from '../../utils'

/** The neighbours of the record a view dialog shows. */
export interface ViewDialogNavigation {
  /** Shows the previous record; omit it on the first one (the button is disabled) */
  onPrevious?: () => void
  /** Shows the next record; omit it on the last one (the button is disabled) */
  onNext?: () => void
  /** The next record is still loading (e.g. the next page of the list) */
  loading?: boolean
}

/**
 * Previous/next buttons beside the close button. `CrudDialogShell` keeps them mounted from one
 * record to the next, and a button without a neighbour is only `aria-disabled`: the focus stays.
 *
 * @internal
 */
export function DialogNavigation({
  navigation: { onPrevious, onNext, loading = false },
  title,
  mobile,
  besideMaximize = false,
}: {
  navigation: ViewDialogNavigation
  /** The record's title, `''` while it loads: announced once the buttons were used */
  title: string
  mobile: boolean
  /** The maximize button is between them and the close button */
  besideMaximize?: boolean
}) {
  const t = useTelamonjsT()
  const [used, setUsed] = useState(false)

  const button = (label: string, key: 'Up' | 'Down', go: (() => void) | undefined) => {
    const Icon = key === 'Up' ? ChevronUp : loading ? Loader2 : ChevronDown
    return (
      <Button
        type='button'
        variant='ghost'
        size='icon'
        className={cn(
          'aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent',
          mobile ? 'h-11 w-11' : 'h-7 w-7'
        )}
        aria-label={label}
        title={`${label} (Alt+${key === 'Up' ? '↑' : '↓'})`}
        aria-keyshortcuts={`Alt+Arrow${key}`}
        aria-disabled={!go || undefined}
        data-nav={key}
        onClick={e => {
          // Safari does not focus a clicked button, and the shortcut clicks it from elsewhere
          e.currentTarget.focus()
          if (!go) return
          setUsed(true)
          go()
        }}
      >
        <Icon className={cn('h-4 w-4', Icon === Loader2 && 'animate-spin')} />
      </Button>
    )
  }

  return (
    <div
      data-slot='dialog-navigation'
      className={cn(
        'absolute z-10 flex',
        // Centered on the close button's line, at its left
        mobile ? 'right-[3.125rem] top-[calc(env(safe-area-inset-top)+0.375rem)]' : 'top-2.5',
        !mobile && (besideMaximize ? 'right-[4.25rem]' : 'right-10')
      )}
    >
      {button(t('dialog.previousRecord'), 'Up', onPrevious)}
      {button(t('dialog.nextRecord'), 'Down', loading ? undefined : onNext)}
      <span role='status' className='sr-only'>
        {used ? title : ''}
      </span>
    </div>
  )
}
