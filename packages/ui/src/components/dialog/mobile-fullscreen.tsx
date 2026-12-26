'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { useIsMobile } from '../../hooks/use-mobile'

/**
 * SheetContent of a dialog on a phone (< 768px): the whole screen (dynamic
 * viewport height, so iOS Safari's toolbars never hide the header), no
 * rounded sheet. The built-in close button becomes a 44px target below the
 * notch.
 *
 * @internal
 */
export const MOBILE_FULLSCREEN_SHEET =
  'inset-0 h-dvh w-full max-w-none rounded-none border-0 p-0 gap-0 flex flex-col ' +
  '[&>[data-slot=sheet-close]]:top-[calc(env(safe-area-inset-top)+0.375rem)] [&>[data-slot=sheet-close]]:right-1.5 ' +
  '[&>[data-slot=sheet-close]]:h-11 [&>[data-slot=sheet-close]]:w-11 ' +
  '[&>[data-slot=sheet-close]]:inline-flex [&>[data-slot=sheet-close]]:items-center [&>[data-slot=sheet-close]]:justify-center'

/** Any other Sheet on a phone: its close button as a 44px target. @internal */
export const SHEET_CLOSE_TARGET =
  '[&>[data-slot=sheet-close]]:top-1.5 [&>[data-slot=sheet-close]]:right-1.5 ' +
  '[&>[data-slot=sheet-close]]:h-11 [&>[data-slot=sheet-close]]:w-11 ' +
  '[&>[data-slot=sheet-close]]:inline-flex [&>[data-slot=sheet-close]]:items-center [&>[data-slot=sheet-close]]:justify-center'

/** Header slot: never scrolls, below the iOS status bar/notch. @internal */
export const MOBILE_DIALOG_HEADER = 'shrink-0 pt-[env(safe-area-inset-top)]'
/** A dialog's title on a phone: up to two lines, a word longer than a line breaks. @internal */
export const MOBILE_DIALOG_TITLE = 'line-clamp-2 break-words'
/** Body slot: the only part that scrolls. @internal */
export const MOBILE_DIALOG_BODY = 'flex-1 min-h-0 overflow-y-auto flex flex-col'
/** Last element of the screen: clears the iOS home indicator. @internal */
export const SAFE_AREA_BOTTOM = 'pb-[env(safe-area-inset-bottom)]'

/**
 * True inside a CRUD dialog shown full screen on a phone: the form inside
 * pins its footer and drops Cancel (the header's close button does it).
 *
 * @internal
 */
export const MobileDialogContext = createContext(false)

/** @internal */
export function useInMobileDialog(): boolean {
  return useContext(MobileDialogContext)
}

/**
 * `useIsMobile` for the frame of a dialog, which is a Sheet or a Dialog: decided when it opens and
 * kept until the next opening. Turning a phone sideways crosses the 768px, and changing the frame
 * mounts the content again, without what was typed in it.
 *
 * @internal
 */
export function useMobileFrame(open: boolean): boolean {
  const live = useIsMobile()
  // `useIsMobile` only knows after the first effects: a dialog mounted already open waits for it
  const [mounted, setMounted] = useState(false)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the point is to run with the effect of `useIsMobile`, in the same batch
  useEffect(() => setMounted(true), [])
  const [frame, setFrame] = useState({ open: false, mobile: live })
  if (mounted && open !== frame.open) setFrame({ open, mobile: open ? live : frame.mobile })
  return open && !frame.open ? live : frame.mobile
}

/** What `useMobileFrame` gave the dialog around, for its header (`null`: not in a dialog). @internal */
export const MobileFrameContext = createContext<boolean | null>(null)

/** The phone layout, as the dialog around has it; on a page, by the width of the screen. @internal */
export function useMobileLayout(): boolean {
  const live = useIsMobile()
  return useContext(MobileFrameContext) ?? live
}
