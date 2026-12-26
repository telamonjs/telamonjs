'use client'

/* eslint-disable react-refresh/only-export-components -- the button is internal to the hook */

import { useState } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { cn } from '../../utils'
import { useTelamonjsT } from '../../i18n/use-t'
import { Button } from '../../ui/button'

/** A maximized dialog: the whole screen, over any size class of the app (hence the `!`). */
const MAXIMIZED_DIALOG = '!h-dvh !max-h-none !w-full !max-w-none !rounded-none !border-0'

/**
 * Maximize button of a dialog, at the left of the close button: the one of `AdminHeader`.
 */
function DialogMaximize({ maximized, onToggle }: { maximized: boolean; onToggle: () => void }) {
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

/**
 * `maximizable` of a dialog: the state, the classes of its `DialogContent` and the button to put in it.
 * `--dialog-nav` is the room that a header leaves at its right (`DialogHeaderContent` does); set it back
 * to 0 around the body, which may hold headers of its own.
 *
 * @internal
 */
export function useMaximize(open: boolean, enabled: boolean) {
  // Every opening starts in the normal size; while closing it stays as it is
  const [size, setSize] = useState({ open, maximized: false })
  if (open !== size.open) setSize({ open, maximized: !open && size.maximized })
  const maximized = enabled && size.maximized
  return {
    maximized,
    className: cn(enabled && '[--dialog-nav:2.75rem]', maximized && MAXIMIZED_DIALOG),
    button: enabled && (
      <DialogMaximize key='maximize' maximized={maximized} onToggle={() => setSize({ open, maximized: !maximized })} />
    ),
  }
}
