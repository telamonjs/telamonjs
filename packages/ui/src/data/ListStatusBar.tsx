'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { isMessageRef, msg, type I18nText } from '../i18n/msg'
import { useTelamonjsT, useText } from '../i18n/use-t'
import { usesCount } from '../i18n/uses-count'
import { useStatusBar } from '../providers/ListDefaultsProvider'
import type { ListStatusBarConfig } from '../types/crud'
import { cn } from '../utils'

/** "100 of 129 {label}", what the app adds after it, and a note at the right. @internal */
export function ListStatusBar({
  count,
  total,
  counterLabel,
  selected = 0,
  children,
  end,
  config,
}: {
  count: number
  total: number
  counterLabel?: I18nText | ((count: number) => string)
  /** Selected rows, counted after `children` */
  selected?: number
  children?: ReactNode
  end?: ReactNode
  config?: ListStatusBarConfig
}) {
  const { count: showCount = true, separator = false } = useStatusBar(config)
  const t = useTelamonjsT()
  const text = useText()
  const tAll = useTranslations()
  // ICU messages only, the domain label is a value, never concatenated
  const counter = (() => {
    if (!counterLabel) return t('data.itemsOfTotal', { count, total })
    if (typeof counterLabel === 'function') {
      return t('data.itemsOfTotalLabel', { count, total, label: counterLabel(total) })
    }
    if (
      isMessageRef(counterLabel) &&
      usesCount(tAll.has(counterLabel.key as never) ? tAll.raw(counterLabel.key as never) : null)
    ) {
      const counted = text(msg(counterLabel.key, { ...counterLabel.values, count: total })) ?? ''
      return t('data.itemsOfTotalCounted', { count, counted })
    }
    return t('data.itemsOfTotalLabel', { count, total, label: text(counterLabel) ?? '' })
  })()
  if (!showCount && !children && selected === 0 && !end) return null
  // The bar cuts what is left of it, and the line is there when `children` starts a line of its own
  const divided = separator && showCount
  const items = (
    <>
      {showCount && <span className={cn(divided && 'pl-4')}>{counter}</span>}
      {divided && children ? (
        <span className='relative flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 pl-4 empty:hidden before:absolute before:left-[7px] before:top-1/2 before:h-3 before:w-px before:-translate-y-1/2 before:bg-border'>
          {children}
        </span>
      ) : (
        children
      )}
      {selected > 0 && (
        <span
          className={cn('font-medium text-foreground', divided && 'pl-4')}
          data-testid='infinite-list-selection-counter'
        >
          {t('data.loadedOfTotal', { selected, loaded: count })}
        </span>
      )}
    </>
  )
  return (
    <div className='flex-shrink-0 flex items-center justify-between gap-3 px-3 py-1 border-t bg-muted/30 text-xs text-muted-foreground'>
      {divided ? (
        <span className='min-w-0 [overflow-wrap:anywhere] [overflow-x:clip]'>
          <span className='-ml-4 flex flex-wrap items-center gap-y-0.5'>{items}</span>
        </span>
      ) : (
        <span className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 [overflow-wrap:anywhere]'>
          {items}
        </span>
      )}
      {end}
    </div>
  )
}
