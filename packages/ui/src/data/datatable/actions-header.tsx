'use client'

import type { CellContext, HeaderContext, Row } from '@tanstack/react-table'
import { Checkbox } from '../../ui/checkbox'
import { DataTableActions } from '../../components/data/DataTableActions'
import type { DataTableActionsConfig } from '../../types/actions'
import { useTelamonjsT } from '../../i18n/use-t'
import { useListDefaults } from '../../providers/ListDefaultsProvider'

/**
 * Header of the actions column the library adds: for screen readers only, as an
 * empty `<th>` fails axe's empty-table-header, unless the app shows it (`actionsHeader`). Also what tells that column from
 * an app's own `actions` column (see `isPinnedActions`).
 * @internal
 */
export function ActionsHeader() {
  const t = useTelamonjsT()
  const { actionsHeader } = useListDefaults()
  return <span className={actionsHeader ? 'ml-auto' : 'sr-only'}>{t('list.actionsColumn')}</span>
}

/** Header of the arrow column of rows that open in place, by the same rules. @internal */
export function ExpandHeader() {
  const t = useTelamonjsT()
  return <span className='sr-only'>{t('list.rowDetails')}</span>
}

/** Header of the selection column. @internal */
export function SelectAllHeader<TData, TValue>({ table }: HeaderContext<TData, TValue>) {
  const t = useTelamonjsT()
  return (
    <Checkbox
      checked={table.getIsAllPageRowsSelected()}
      onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
      aria-label={t('list.selectAll')}
    />
  )
}

/** The cell of the selection column. @internal */
export function SelectCell<TData, TValue>({ row }: CellContext<TData, TValue>) {
  const t = useTelamonjsT()
  return (
    <Checkbox
      checked={row.getIsSelected()}
      onCheckedChange={value => row.toggleSelected(!!value)}
      aria-label={t('list.selectRow')}
      onClick={e => e.stopPropagation()} // Prevent row click
    />
  )
}

/** The cell of the actions column; the config comes in the column's `meta`. */
export function ActionsCell<TData, TValue>({ row, column }: CellContext<TData, TValue>) {
  const { actionsConfig } = column.columnDef.meta as { actionsConfig: DataTableActionsConfig<TData> }
  return (
    <DataTableActions
      row={row as Row<TData> & { original: TData & { id: string | number | BigInt } }}
      config={actionsConfig}
    />
  )
}
