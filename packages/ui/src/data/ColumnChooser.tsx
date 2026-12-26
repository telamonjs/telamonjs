'use client'

import type { ReactNode } from 'react'
import { useTelamonjsT } from '../i18n/use-t'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'

export interface ColumnChoice {
  id: string
  label: string
  visible: boolean
}

/** "Columns": a checkbox per column that can hide, in a popover. @internal */
export function ColumnChooser({
  columns,
  onToggle,
  trigger,
}: {
  columns: ColumnChoice[]
  onToggle: (id: string, visible: boolean) => void
  trigger: ReactNode
}) {
  const t = useTelamonjsT()
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align='end'
        collisionPadding={8}
        aria-label={t('list.columnVisibility')}
        className='max-h-[var(--radix-popover-content-available-height)] w-auto min-w-[200px] max-w-xs overflow-y-auto'
      >
        <div className='space-y-2'>
          <h4 className='font-medium leading-snug'>{t('list.columnVisibility')}</h4>
          <div className='space-y-2'>
            {columns.map(column => (
              // The label holds its field: `id` may repeat one of the page
              <label key={column.id} className='flex items-center space-x-2 text-sm font-medium leading-none max-md:min-h-8'>
                <input
                  type='checkbox'
                  id={column.id}
                  checked={column.visible}
                  onChange={e => onToggle(column.id, e.target.checked)}
                  className='h-4 w-4 shrink-0 dark:[color-scheme:dark]'
                />
                <span className='min-w-0 [overflow-wrap:anywhere]'>{column.label}</span>
              </label>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
