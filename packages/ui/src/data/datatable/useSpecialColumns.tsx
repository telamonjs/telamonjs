'use client'

import { useMemo } from 'react'
import { ColumnDef, Row } from '@tanstack/react-table'
import { Checkbox } from '../../ui/checkbox'
import { DataTableActions } from '../../components/data/DataTableActions'
import { DataTableActionsConfig } from '../../types/actions'
import { useTelamonjsT } from '../../i18n/use-t'
import { ActionsHeader, ExpandHeader } from './actions-header'
import { ReorderCell } from './reorder-rows'
import { ExpandCell } from '../row-expand-parts'

export interface UseSpecialColumnsOptions<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  enableRowSelection: boolean
  enableBulkActions: boolean
  enableSelection: boolean
  /** The arrow column of rows that open in place (`expand`). */
  enableExpand: boolean
  enableActions: boolean
  actionsConfig?: DataTableActionsConfig<TData>
  /** A drag-handle column before every other (`DataTable` `reorder`). */
  enableReorder?: boolean
}

/**
 * Injects DataTable's special columns into the user-provided definitions:
 * 1. Selection checkbox column (first) when row selection is enabled
 * 2. Arrow column (after it) when the rows open in place
 * 3. Actions column (last) when actionsConfig is provided and no 'actions'
 *    column already exists
 *
 * @internal Extracted from DataTable.tsx (columnsWithSpecialColumns)
 */
export function useSpecialColumns<TData, TValue>({
  columns,
  enableRowSelection,
  enableBulkActions,
  enableSelection,
  enableExpand,
  enableActions,
  actionsConfig,
  enableReorder = false,
}: UseSpecialColumnsOptions<TData, TValue>): ColumnDef<TData, TValue>[] {
  const t = useTelamonjsT()
  return useMemo(() => {
    let finalColumns = [...columns]

    // 1. Add the arrow column, before the data ones, when the rows open in place
    if (enableExpand) {
      const expandColumn: ColumnDef<TData, TValue> = {
        id: 'expand',
        header: ExpandHeader,
        cell: ExpandCell,
        enableSorting: false,
        enableColumnFilter: false,
        enableHiding: false,
      }
      finalColumns = [expandColumn, ...finalColumns]
    }

    // 2. Add checkbox column (first) if row selection is enabled
    if (enableRowSelection || (enableBulkActions && enableSelection)) {
      const checkboxColumn: ColumnDef<TData, TValue> = {
        id: 'select',
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
            aria-label={t('list.selectAll')}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={value => row.toggleSelected(!!value)}
            aria-label={t('list.selectRow')}
            onClick={e => e.stopPropagation()} // Prevent row click
          />
        ),
        enableSorting: false,
        enableColumnFilter: false,
        enableHiding: false,
      }
      finalColumns = [checkboxColumn, ...finalColumns]
    }

    // 3. Add actions column (last) if enabled and not already present
    const hasActionsColumn = finalColumns.some(col => col.id === 'actions')
    // No action enabled, or only a view hideLoneView leaves out: the column would be empty
    const standard = actionsConfig?.standard
    const noActions =
      !standard?.edit &&
      !standard?.delete &&
      !actionsConfig?.custom?.length &&
      (!standard?.view || actionsConfig?.hideLoneView)
    if (!hasActionsColumn && enableActions && actionsConfig && !noActions) {
      const actionsColumn: ColumnDef<TData, TValue> = {
        id: 'actions',
        // Export ignores this column by id
        header: ActionsHeader,
        cell: ({ row }) => (
          <DataTableActions
            row={
              row as Row<TData> & {
                original: TData & { id: string | number | BigInt }
              }
            }
            config={actionsConfig}
          />
        ),
      }
      finalColumns = [...finalColumns, actionsColumn]
    }

    // 4. Drag handle column (first of all) when the rows are reorderable
    if (enableReorder) {
      const reorderColumn: ColumnDef<TData, TValue> = {
        id: 'reorder',
        // an empty <th> fails axe's empty-table-header; export ignores it by id
        header: () => <span className='sr-only'>{t('data.reorderColumn')}</span>,
        // a stable component: flexRender mounts a cell function as a component, so an inline
        // one would remount the handle (and drop its focus) each time the columns rebuild
        cell: ReorderCell,
        enableSorting: false,
        enableColumnFilter: false,
        enableHiding: false,
      }
      finalColumns = [reorderColumn, ...finalColumns]
    }

    return finalColumns
  }, [
    columns,
    enableReorder,
    enableRowSelection,
    enableBulkActions,
    enableSelection,
    enableExpand,
    enableActions,
    actionsConfig,
    t,
  ])
}
