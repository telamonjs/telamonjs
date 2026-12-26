'use client'

import { createContext, useContext, useMemo, type ComponentProps, type ReactNode } from 'react'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { CellContext } from '@tanstack/react-table'
import { cn } from '../../utils/cn'
import { ReorderHandle } from '../reorder-handle'
import { useReorderDnd, type useReorder } from '../use-reorder'

/** The table's reorder state, read by the handle cells. @internal */
export interface TableReorderState {
  state: ReturnType<typeof useReorder<unknown>>
  /** Off with this reason ('' when there is none to show). */
  off?: string
}

const TableReorderContext = createContext<TableReorderState | null>(null)
type RowHandleBits = Pick<ReturnType<typeof useSortable>, 'attributes' | 'listeners' | 'setActivatorNodeRef'>
const RowSortableContext = createContext<RowHandleBits | null>(null)

/**
 * dnd-kit around the whole table (its live region is a `<div>`, never inside
 * `<table>`), with the rows as the sortable items.
 * @internal
 */
export function TableReorder({ value, children }: { value: TableReorderState | undefined; children: ReactNode }) {
  if (!value) return <>{children}</>
  return <TableReorderProvider value={value}>{children}</TableReorderProvider>
}

function TableReorderProvider({ value, children }: { value: TableReorderState; children: ReactNode }) {
  const dnd = useReorderDnd(value.state)
  return (
    <TableReorderContext.Provider value={value}>
      <DndContext {...dnd} collisionDetection={closestCenter}>
        <SortableContext items={value.state.ids} strategy={verticalListSortingStrategy} disabled={value.off !== undefined}>
          {children}
        </SortableContext>
      </DndContext>
    </TableReorderContext.Provider>
  )
}

/** A body row that moves with the drag when the table is reorderable, a plain `<tr>` otherwise. @internal */
export function BodyRow({ id, ...props }: ComponentProps<'tr'> & { id: string }) {
  const reorder = useContext(TableReorderContext)
  if (!reorder) return <tr {...props} />
  return <SortableRow id={id} off={reorder.off !== undefined} {...props} />
}

function SortableRow({ id, off, className, style, ...props }: ComponentProps<'tr'> & { id: string; off: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: off,
  })
  const handle = useMemo(
    () => ({ attributes, listeners, setActivatorNodeRef }),
    [attributes, listeners, setActivatorNodeRef]
  )
  return (
    <RowSortableContext.Provider value={handle}>
      <tr
        ref={setNodeRef}
        style={{ ...style, transform: CSS.Translate.toString(transform), transition }}
        className={cn(className, isDragging && 'relative z-[9] bg-background even:bg-background hover:bg-background opacity-80 shadow-sm')}
        {...props}
      />
    </RowSortableContext.Provider>
  )
}

/** The drag handle of a row: the cell of the table's reorder column. @internal */
export function RowReorderHandle({ id }: { id: string }) {
  const reorder = useContext(TableReorderContext)
  const bits = useContext(RowSortableContext)
  if (!reorder || !bits) return null
  const { state, off } = reorder
  const { attributes, listeners, setActivatorNodeRef } = bits
  return (
    <ReorderHandle
      activatorRef={setActivatorNodeRef}
      attributes={attributes}
      listeners={listeners}
      name={state.labelOf(id)}
      disabled={off !== undefined}
      reason={off}
      onArrow={delta => state.moveBy(id, delta)}
    />
  )
}

/**
 * The cell of the reorder column, a stable component: flexRender mounts a cell
 * function as a component, so an inline one would remount the handle (and drop
 * its focus) each time the columns rebuild. @internal
 */
export function ReorderCell<TData, TValue>({ row }: CellContext<TData, TValue>) {
  return <RowReorderHandle id={row.id} />
}
