'use client'

import { Maximize2, Minimize2 } from 'lucide-react'
import { useTelamonjsT } from '../../i18n/use-t'
import { Button } from '../../ui/button'

/** A maximized dialog: the whole screen, over any size class of the app (hence the `!`). @internal */
export const MAXIMIZED_DIALOG = '!h-dvh !max-h-none !w-full !max-w-none !rounded-none !border-0'

/**
 * Maximize button of a dialog, at the left of the close button: the one of `AdminHeader`.
 *
 * @internal
 */
export function DialogMaximize({ maximized, onToggle }: { maximized: boolean; onToggle: () => void }) {
  const t = useTelamonjsT()
  const label = maximized ? t('shell.exitFullscreen') : t('shell.fullscreen')
  const Icon = maximized ? Minimize2 : Maximize2
  return (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      data-slot='dialog-maximize'
      className='absolute right-10 top-2.5 z-10 h-7 w-7'
      // Without the "(Esc)" of the page header: here Esc closes the dialog
      title={label}
      aria-label={label}
      onClick={e => {
        // Safari does not focus a clicked button
        e.currentTarget.focus()
        onToggle()
      }}
    >
      <Icon className='h-3.5 w-3.5' />
    </Button>
  )
}
