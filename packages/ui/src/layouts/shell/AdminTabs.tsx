'use client'

import { cn } from '../../utils'
import { ContentTabs, type TabItem, type ContentTabsVariant } from '../content-tabs'
import { withinSection } from './SectionContext'
import { PageTabsContext } from './page-chrome'

export interface AdminTabsProps {
  tabs: TabItem[]
  value?: string
  onValueChange?: (value: string) => void
  /** Fill remaining height (default: true) — use for full-height content like maps */
  fillHeight?: boolean
  /** Compact tab sizing (default: false) */
  compact?: boolean
  /** ContentTabs visual variant (default: 'default') */
  variant?: ContentTabsVariant
  className?: string
}

/**
 * AdminTabs — ContentTabs wrapper for page layouts with height-filling CSS.
 *
 * Injects flex-1 min-h-0 so tab content fills the ShellPage container, and the
 * active panel scrolls on its own (a list with its own scroller fits, so it never scrolls twice).
 * ContentTabs itself is NOT modified — 24+ dialogs use it directly.
 *
 * Each tab's content is a section: an `AdminHeader` inside it goes compact
 * (the tab label already names the page; see `AdminHeaderProps.inSection`).
 *
 * @example
 * ```tsx
 * <ShellPage>
 *   <AdminHeader title="Cadastros" icon={Database} />
 *   <AdminTabs tabs={tabs} value={activeTab} onValueChange={setActiveTab} />
 * </ShellPage>
 * ```
 */
export function AdminTabs({
  tabs,
  value,
  onValueChange,
  fillHeight = true,
  compact = false,
  variant = 'default',
  className,
}: AdminTabsProps) {
  return (
    // the strip (default variant) is a page chrome band, see PAGE_CHROME
    <PageTabsContext.Provider value>
      <ContentTabs
        tabs={tabs.map(withinSection)}
        variant={variant}
        compact={compact}
        flush
        value={value}
        onValueChange={onValueChange}
        className={cn(
          fillHeight && [
            'flex flex-col flex-1 min-h-0',
            '[&>div:last-child]:flex-1 [&>div:last-child]:min-h-0 [&>div:last-child]:mt-0',
            // The panel scrolls, not the page: the header and the tab strip stay on screen
            '[&>div:last-child>div]:h-full [&>div:last-child>div]:overflow-y-auto',
          ],
          className
        )}
      />
    </PageTabsContext.Provider>
  )
}
