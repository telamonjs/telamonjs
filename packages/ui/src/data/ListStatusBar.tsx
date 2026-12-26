'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { isMessageRef, msg, type I18nText } from '../i18n/msg'
import { useTelamonjsT, useText } from '../i18n/use-t'
import { usesCount } from '../i18n/uses-count'

/** "100 of 129 {label}", what the app adds after it, and a note at the right. @internal */
export function ListStatusBar({
  count,
  total,
  counterLabel,
  selected = 0,
  children,
  end,
}: {
  count: number
  total: number
  counterLabel?: I18nText | ((count: number) => string)
  /** Selected rows, counted after `children` */
  selected?: number
  children?: ReactNode
  end?: ReactNode
}) {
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
  return (
    <div className='flex-shrink-0 flex items-center justify-between gap-3 px-3 py-1 border-t bg-muted/30 text-xs text-muted-foreground'>
      <span className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 [overflow-wrap:anywhere]'>
        <span>{counter}</span>
        {children}
        {selected > 0 && (
          <span className='font-medium text-foreground' data-testid='infinite-list-selection-counter'>
            {t('data.loadedOfTotal', { selected, loaded: count })}
          </span>
        )}
      </span>
      {end}
    </div>
  )
}
