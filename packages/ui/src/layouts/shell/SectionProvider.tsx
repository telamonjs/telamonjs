'use client'

import type { ReactNode } from 'react'
import { SectionContext } from './SectionContext'

/**
 * Marks its children as a section's content, like an `AdminTabs` tab: an
 * `AdminHeader` inside goes compact and a `ListPage` moves its actions into
 * the list toolbar. For a page that is itself one section (its own route, with
 * the app's heading above), without a one-tab `AdminTabs`.
 */
export function SectionProvider({ children }: { children: ReactNode }) {
  return <SectionContext.Provider value>{children}</SectionContext.Provider>
}
