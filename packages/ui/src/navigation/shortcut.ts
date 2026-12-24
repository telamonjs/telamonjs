'use client'

import { useSyncExternalStore } from 'react'

// Shortcuts are written once as `Ctrl+…`; a Mac shows them with ⌘. The server snapshot is
// "not a Mac", so the first client render matches the HTML before switching.
// Apart from CommandPalette.tsx, which the shell loads only on demand (cmdk).
const noSubscribe = () => () => undefined
const isMacPlatform = () => /Mac|iPhone|iPad/.test(navigator.platform)

/** @internal */
export const useIsMac = () => useSyncExternalStore(noSubscribe, isMacPlatform, () => false)

/** @internal */
export const displayShortcut = (shortcut: string, isMac: boolean) =>
  isMac ? shortcut.replace(/Ctrl\+/g, '⌘') : shortcut
