'use client'

import type { CellContext, Row } from '@tanstack/react-table'
import { DataTableActions } from '../../components/data/DataTableActions'
import type { DataTableActionsConfig } from '../../types/actions'
import { useTelamonjsT } from '../../i18n/use-t'

/**
 * Header of the actions column the library adds: for screen readers only, as an
 * empty `<th>` fails axe's empty-table-header. Also what tells that column from
 * an app's own `actions` column (see `isPinnedActions`).
 * @internal
 */
export function ActionsHeader() {
  const t = useTelamonjsT()
  return <span className='sr-only'>{t('list.actionsColumn')}</span>
}

/** Header of the arrow column of rows that open in place, by the same rules. @internal */
export function ExpandHeader() {
  const t = useTelamonjsT()
  return <span className='sr-only'>{t('list.rowDetails')}</span>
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
