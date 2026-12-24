'use client'

import type { ReactNode } from 'react'
import { PAGE_CHROME } from '../layouts/shell/page-chrome'
import type { StatusTone } from '../types/dialog-header'
import { cn } from '../utils'
import { STATUS_TONE_BADGE } from '../utils/color-presets'
import { renderIcon, type IconType } from '../utils/icon'

export interface ListNoticeProps {
  /** Colours of the status tones. `danger` is announced at once (`role='alert'`), the others politely. Default `'info'`. */
  tone?: StatusTone
  /** A Lucide icon name, component or element, before the text. */
  icon?: IconType
  /** A button or link at the end; under the text when both do not fit in one line. */
  action?: ReactNode
  /** The text. */
  children: ReactNode
}

/**
 * ListNotice - an edge-to-edge strip that says something about a whole list.
 *
 * Made for `list.notice` of a `CrudConfig`: between the toolbar and the rows,
 * and it does not scroll with them.
 *
 * @category Data
 *
 * @example
 * ```tsx
 * function OverdueNotice() {
 *   const { data } = useQuery({ queryKey: ['invoices', 'overdue'], queryFn: invoicesApi.overdue })
 *   if (!data?.count) return null
 *   return (
 *     <ListNotice tone='warning' icon='AlertTriangle' action={<Link href='/admin/invoices?status=overdue'>Review</Link>}>
 *       {data.count} invoices are overdue
 *     </ListNotice>
 *   )
 * }
 *
 * list: { columns, notice: OverdueNotice }
 * ```
 */
export function ListNotice({ tone = 'info', icon, action, children }: ListNoticeProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      data-tone={tone}
      className={cn(
        'flex w-full shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-2 text-sm lg:px-4',
        // a band of the page chrome, like the toolbar above it
        PAGE_CHROME,
        STATUS_TONE_BADGE[tone]
      )}
    >
      <div className='flex min-w-0 flex-[1_1_12rem] items-start gap-2'>
        {icon && <span aria-hidden='true' className='mt-0.5 shrink-0'>{renderIcon(icon, 'h-4 w-4')}</span>}
        <div className='min-w-0 [overflow-wrap:anywhere]'>{children}</div>
      </div>
      {action && <div className='flex shrink-0 items-center gap-2'>{action}</div>}
    </div>
  )
}
