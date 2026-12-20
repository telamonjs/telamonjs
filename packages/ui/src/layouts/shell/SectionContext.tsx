'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * True inside the content of an `AdminTabs` / `AdminPortal` section, where the
 * tab or rail label already names the page: an `AdminHeader` there goes compact.
 *
 * `AdminHeader` and `ListPage` read it; apps set it with `SectionProvider`.
 */
export const SectionContext = createContext(false)

export function useInSection(): boolean {
  return useContext(SectionContext)
}

/**
 * True in the `header` of an `embedded` `ListPage`: a header there is not the
 * page's own (`AdminHeaderDefaultsProvider` skips it, as one in a section).
 */
export const NestedHeaderContext = createContext(false)

export function useNestedHeader(): boolean {
  const inEmbeddedList = useContext(NestedHeaderContext)
  const inSection = useContext(SectionContext)
  return inEmbeddedList || inSection
}

/** Marks a section's content (`AdminTabs`/`AdminPortal` wrap each tab's `content`). */
export function withinSection<T extends { content: ReactNode }>(tab: T): T {
  return {
    ...tab,
    content: <SectionContext.Provider value>{tab.content}</SectionContext.Provider>,
  }
}

/**
 * The spot at the right end of a `ListPage` toolbar where a compact
 * `AdminHeader` (in the list's `header`) portals its actions. Provided by
 * `ListPage` only inside a section; `null` everywhere else.
 */
export interface ListToolbarSlotValue {
  node: HTMLElement | null
  register: (node: HTMLElement | null) => void
}

export const ListToolbarSlotContext = createContext<ListToolbarSlotValue | null>(null)

export function useListToolbarSlot(): ListToolbarSlotValue | null {
  return useContext(ListToolbarSlotContext)
}
