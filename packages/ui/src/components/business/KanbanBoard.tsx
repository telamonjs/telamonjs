'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '../../utils'
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '../../ui/avatar'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { Clock } from 'lucide-react'
import { format } from 'date-fns'
import { useTelamonjsT } from '../../i18n/use-t'
import { useFormat } from '../../i18n/use-format'
import { useDateFnsLocale } from '../../i18n/use-date-fns-locale'

/**
 * Kanban card (the default card renderer's shape). With `renderCard`, cards can be any
 * object with an `id`.
 */
export interface KanbanCard {
  id: string
  title: string
  description?: string
  assignee?: {
    name: string
    avatar?: string
  }
  priority?: 'low' | 'medium' | 'high'
  dueDate?: Date
  tags?: string[]
}

/**
 * Kanban column. `TCard` is the card type (default `KanbanCard`); add your own fields to the
 * column type (`KanbanColumn<Deal> & { isLost: boolean }`) and they reach every callback.
 */
export interface KanbanColumn<TCard extends { id: string } = KanbanCard> {
  id: string
  title: string
  cards: TCard[]
  color?: string
  /** WIP limit, display only ("3 / 5" in the header). */
  limit?: number
  /** `false`: the cards of this column cannot be picked up. Default `true`. */
  draggable?: boolean
  /** `false`: the column does not accept drops. Default `true`. */
  droppable?: boolean
  /** Shows a "Load more" button at the bottom of the column (calls `onLoadMore`). */
  hasMore?: boolean
  /**
   * Figures for the whole column when it is paginated: they replace the count and sum of the
   * loaded cards in the header.
   */
  total?: { count: number; sum?: number }
}

type CardOf<C> = C extends KanbanColumn<infer T> ? T : never
type NumericKeys<T> = {
  [K in keyof T]-?: T[K] extends number | null | undefined ? K : never
}[keyof T] &
  string

/**
 * KanbanBoard props
 */
export interface KanbanBoardProps<
  TColumn extends KanbanColumn<{ id: string }> = KanbanColumn,
> {
  columns: TColumn[]
  /**
   * Called after a drop on another column. Return a promise for an optimistic move: the card
   * stays in the target column while it runs (pending, cannot be moved again) and goes back to
   * its original place if it rejects. A plain `void` keeps the board controlled by `columns`.
   */
  onCardMove: (cardId: string, fromColumn: string, toColumn: string) => void | Promise<unknown>
  /** Runs before `onCardMove`; `false` (or a rejection) cancels the move. */
  confirmOnDrop?: (from: TColumn, to: TColumn, card: CardOf<TColumn>) => boolean | Promise<boolean>
  onCardClick?: (card: CardOf<TColumn>) => void
  /** Draws the card content (inside the board's card shell). */
  renderCard?: (card: CardOf<TColumn>) => ReactNode
  /** Replaces the whole column header; receives the cards currently shown in the column. */
  renderColumnHeader?: (column: TColumn, cards: CardOf<TColumn>[]) => ReactNode
  /**
   * Adds a sum to the default header: `sum` names a numeric card field, `format: 'money'` reads
   * it as integer cents in the app currency. It sums the loaded cards unless `column.total.sum`
   * is set.
   */
  columnSummary?: { sum?: NumericKeys<CardOf<TColumn>>; format?: 'money' | 'number' }
  /** Called by the "Load more" button of a column with `hasMore`; loading while it runs. */
  onLoadMore?: (columnId: string) => void | Promise<unknown>
  /** Card name in screen-reader announcements. Default: `card.title`, else the id. */
  getCardLabel?: (card: CardOf<TColumn>) => string
  /**
   * `'card'` (default): each column is a card, the board has gaps. `'flush'`: a full-bleed work
   * screen, with borderless columns side by side, filling the container's height (give the board
   * `className="h-full"` inside a parent with a height); only each card list scrolls, under a
   * sticky header with a strip in `column.color`.
   */
  variant?: 'card' | 'flush'
  /**
   * `'fixed'` (default): every column is 320px wide. `'fit'`: the columns share the board's
   * width, 200px each at least; the board scrolls sideways when they do not fit.
   */
  columnWidth?: 'fixed' | 'fit'
  className?: string
}

type Item = { id: string }
type Column = KanbanColumn<Item>
type Lane = { column: Column; cards: Item[] }
type Move = { origin?: string; to: string; index: number; phase: 'confirm' | 'move' | 'done' }

const priorityStyles = {
  low: 'bg-blue-100 text-blue-800',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-red-100 text-red-800',
}

const priorityLabelKeys = {
  low: 'business.kanban.priorityLow',
  medium: 'business.kanban.priorityMedium',
  high: 'business.kanban.priorityHigh',
} as const

const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  typeof (v as PromiseLike<unknown> | undefined)?.then === 'function'

const laneOf = (lanes: Lane[], id: UniqueIdentifier) =>
  lanes.find(l => l.column.id === id) ?? lanes.find(l => l.cards.some(c => c.id === id))

/** Column id of a card in the `columns` prop (the app's truth, without moves applied). */
const columnIdOf = (columns: Column[], cardId: string) =>
  columns.find(c => c.cards.some(card => card.id === cardId))?.id

/** Drops settled moves that `columns` no longer contradicts. Same object when nothing changes. */
function pruneSettled(moves: Record<string, Move>, columns: Column[]) {
  const stale = Object.keys(moves).filter(
    id => moves[id].phase === 'done' && columnIdOf(columns, id) !== moves[id].origin
  )
  if (stale.length === 0) return moves
  const next = { ...moves }
  for (const id of stale) delete next[id]
  return next
}

function DefaultCardContent({ card }: { card: KanbanCard }) {
  const t = useTelamonjsT()
  const dateFnsLocale = useDateFnsLocale()
  return (
    <>
      <h4 className='font-semibold text-sm mb-2'>{card.title}</h4>
      {card.description && (
        <p className='text-xs text-muted-foreground mb-3 line-clamp-2'>{card.description}</p>
      )}

      {card.tags && card.tags.length > 0 && (
        <div className='flex flex-wrap gap-1 mb-3'>
          {card.tags.map(tag => (
            <Badge key={tag} variant='outline' className='text-xs'>
              {tag}
            </Badge>
          ))}
        </div>
      )}

      <div className='flex items-center justify-between gap-2'>
        <div className='flex items-center gap-2'>
          {card.assignee && (
            <Avatar className='w-6 h-6'>
              <AvatarImage src={card.assignee.avatar} alt={card.assignee.name} />
              <AvatarFallback className='text-xs'>{card.assignee.name.charAt(0)}</AvatarFallback>
            </Avatar>
          )}
          {card.priority && (
            <Badge variant='secondary' className={cn('text-xs', priorityStyles[card.priority])}>
              {t(priorityLabelKeys[card.priority])}
            </Badge>
          )}
        </div>

        {card.dueDate && (
          <div className='flex items-center gap-1 text-xs text-muted-foreground'>
            <Clock className='w-3 h-3' />
            <span>{format(card.dueDate, 'dd/MM', { locale: dateFnsLocale })}</span>
          </div>
        )}
      </div>
    </>
  )
}

function SortableCard({
  card,
  draggable,
  droppable,
  pending,
  onClick,
  children,
}: {
  card: Item
  draggable: boolean
  droppable: boolean
  pending: boolean
  onClick?: (card: Item) => void
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: { draggable: !draggable || pending, droppable: !droppable },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      aria-busy={pending || undefined}
      className={cn('mb-2', isDragging && 'opacity-50', pending && 'opacity-60')}
    >
      <Card
        className={cn('cursor-pointer hover:shadow-md transition-shadow', onClick && 'hover:border-primary')}
        onClick={() => onClick?.(card)}
      >
        <CardContent className='p-3'>{children}</CardContent>
      </Card>
    </div>
  )
}

/** Column body as a drop target, so an empty column still accepts a card. */
function ColumnDropZone({
  columnId,
  disabled,
  children,
}: {
  columnId: string
  disabled: boolean
  children: ReactNode
}) {
  const { setNodeRef } = useDroppable({ id: columnId, disabled })
  return (
    <div ref={setNodeRef} className='min-h-[200px]'>
      {children}
    </div>
  )
}

/**
 * KanbanBoard - Kanban board component with drag & drop (pointer and keyboard)
 *
 * @example
 * ```tsx
 * <KanbanBoard
 *   columns={stages} // KanbanColumn<Deal>[]
 *   renderCard={deal => <DealCard deal={deal} />}
 *   columnSummary={{ sum: 'amount', format: 'money' }}
 *   confirmOnDrop={(from, to) => (to.isLost ? askLossReason() : true)}
 *   onCardMove={(id, from, to) => api.move(id, to)} // a promise: optimistic, reverts on reject
 *   onLoadMore={stageId => fetchNextPage(stageId)}
 * />
 * ```
 */
export function KanbanBoard<TColumn extends KanbanColumn<{ id: string }> = KanbanColumn>(
  props: KanbanBoardProps<TColumn>
) {
  // ponytail: one cast to the loose shape; the generic signature types the app's side.
  const {
    columns,
    onCardMove,
    confirmOnDrop,
    onCardClick,
    renderCard,
    renderColumnHeader,
    columnSummary,
    onLoadMore,
    getCardLabel,
    variant = 'card',
    columnWidth = 'fixed',
    className,
  } = props as unknown as KanbanBoardProps<Column> & {
    confirmOnDrop?: (from: Column, to: Column, card: Item) => boolean | Promise<boolean>
    onCardClick?: (card: Item) => void
    renderCard?: (card: Item) => ReactNode
    renderColumnHeader?: (column: Column, cards: Item[]) => ReactNode
    columnSummary?: { sum?: string; format?: 'money' | 'number' }
    getCardLabel?: (card: Item) => string
  }
  const t = useTelamonjsT()
  const fmt = useFormat()
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null)
  const [moves, setMoves] = useState<Record<string, Move>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})

  // Columns as shown: the prop, with moves in flight (or settled, until the prop catches up) applied.
  const lanes = useMemo<Lane[]>(() => {
    const result = columns.map(column => ({ column, cards: column.cards.slice() }))
    for (const [cardId, move] of Object.entries(moves)) {
      if (move.phase === 'confirm') continue
      const from = result.find(l => l.cards.some(c => c.id === cardId))
      const to = result.find(l => l.column.id === move.to)
      if (!from || !to) continue
      const card = from.cards.splice(from.cards.findIndex(c => c.id === cardId), 1)[0]
      to.cards.splice(Math.min(move.index, to.cards.length), 0, card)
    }
    return result
  }, [columns, moves])

  // A settled move gives way once `columns` no longer shows the card where it was dropped from
  // (the app caught up, or the card is elsewhere now). Adjusted during render, on a new `columns`.
  const [seenColumns, setSeenColumns] = useState(columns)
  if (seenColumns !== columns) {
    setSeenColumns(columns)
    setMoves(prev => pruneSettled(prev, columns))
  }
  const latestColumns = useRef(columns)
  useEffect(() => {
    latestColumns.current = columns
  }, [columns])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const findCard = (id: UniqueIdentifier) =>
    lanes.flatMap(l => l.cards).find(c => c.id === id)
  const labelOf = (id: UniqueIdentifier) => {
    const card = findCard(id)
    if (!card) return String(id)
    if (getCardLabel) return getCardLabel(card)
    const title = (card as { title?: unknown }).title
    return typeof title === 'string' ? title : card.id
  }
  const columnTitle = (id: UniqueIdentifier) => laneOf(lanes, id)?.column.title ?? String(id)

  const announcements: Announcements = {
    onDragStart: ({ active }) => t('business.kanban.dragStart', { card: labelOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('business.kanban.dragOver', { card: labelOf(active.id), column: columnTitle(over.id) })
        : t('business.kanban.dragOverNone', { card: labelOf(active.id) }),
    onDragEnd: ({ active, over }) =>
      over
        ? t('business.kanban.dragEnd', { card: labelOf(active.id), column: columnTitle(over.id) })
        : t('business.kanban.dragCancel', { card: labelOf(active.id) }),
    onDragCancel: ({ active }) => t('business.kanban.dragCancel', { card: labelOf(active.id) }),
  }

  const commit = async (card: Item, from: Column, to: Column, index: number, previous?: Move) => {
    const put = (move?: Move) =>
      setMoves(prev => {
        const next = { ...prev }
        if (move) next[card.id] = move
        else delete next[card.id]
        return next
      })
    const origin = columnIdOf(columns, card.id)
    const move: Move = { origin, to: to.id, index, phase: 'confirm' }

    if (confirmOnDrop) {
      put(move)
      const ok = await Promise.resolve()
        .then(() => confirmOnDrop(from, to, card))
        .catch(() => false)
      if (!ok) return put(previous)
    }

    let result: unknown
    try {
      result = onCardMove(card.id, from.id, to.id)
    } catch {
      return put(previous)
    }
    // A plain `void`: the app's `columns` decide where the card is (controlled, as before).
    if (!isThenable(result)) return put(previous)
    put({ ...move, phase: 'move' })
    try {
      await result
      setMoves(prev => pruneSettled({ ...prev, [card.id]: { ...move, phase: 'done' } }, latestColumns.current))
    } catch {
      // The app reports the error in its own onCardMove; the board only puts the card back.
      put(previous)
    }
  }

  const handleDragStart = (event: DragStartEvent) => setActiveId(event.active.id)

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = event
    if (!over) return
    const current = moves[String(active.id)]
    if (current && current.phase !== 'done') return

    const fromLane = lanes.find(l => l.cards.some(c => c.id === active.id))
    // `over` is a column body (droppable) or a card inside a column
    const toLane = laneOf(lanes, over.id)
    if (!fromLane || !toLane || fromLane === toLane) return
    if (fromLane.column.draggable === false || toLane.column.droppable === false) return

    const card = fromLane.cards.find(c => c.id === active.id)
    if (!card) return
    const overIndex = toLane.cards.findIndex(c => c.id === over.id)
    void commit(card, fromLane.column, toLane.column, overIndex >= 0 ? overIndex : toLane.cards.length, current)
  }

  const loadMore = async (columnId: string) => {
    if (!onLoadMore) return
    setLoading(prev => ({ ...prev, [columnId]: true }))
    try {
      await onLoadMore(columnId)
    } catch {
      // The app reports the error in its own onLoadMore.
    } finally {
      setLoading(prev => ({ ...prev, [columnId]: false }))
    }
  }

  const summaryOf = (lane: Lane) => {
    const key = columnSummary?.sum
    if (!key) return null
    const sum =
      lane.column.total?.sum ??
      lane.cards.reduce((acc, c) => acc + (Number((c as Record<string, unknown>)[key]) || 0), 0)
    return columnSummary?.format === 'money' ? fmt.currency(sum / 100) : fmt.number(sum)
  }

  const activeCard = activeId == null ? undefined : findCard(activeId)
  const flush = variant === 'flush'
  const fit = columnWidth === 'fit'
  const width = fit ? 'min-w-[200px] flex-1' : 'flex-shrink-0 w-80'
  const drawCard = (card: Item) =>
    renderCard ? renderCard(card) : <DefaultCardContent card={card as KanbanCard} />

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: t('business.kanban.instructions') },
      }}
    >
      <div
        className={cn(
          flush ? 'flex h-full gap-0 overflow-x-auto' : 'flex gap-4 overflow-x-auto pb-4',
          className
        )}
      >
        {lanes.map((lane, i) => {
          const { column, cards } = lane
          const summary = summaryOf(lane)
          const header = renderColumnHeader ? (
            renderColumnHeader(column, cards)
          ) : (
            <>
              <div className='flex items-center justify-between'>
                <CardTitle className='text-base flex items-center gap-2'>
                  {column.color && !flush && (
                    <div className='w-3 h-3 rounded-full' style={{ backgroundColor: column.color }} />
                  )}
                  {column.title}
                </CardTitle>
                <Badge variant='secondary'>
                  {column.total?.count ?? cards.length}
                  {column.limit && ` / ${column.limit}`}
                </Badge>
              </div>
              {summary && <p className='text-sm font-medium text-muted-foreground'>{summary}</p>}
            </>
          )
          const body = (
            <>
              <SortableContext id={column.id} items={cards.map(c => c.id)} strategy={verticalListSortingStrategy}>
                <ColumnDropZone columnId={column.id} disabled={column.droppable === false}>
                  {cards.map(card => (
                    <SortableCard
                      key={card.id}
                      card={card}
                      draggable={column.draggable !== false}
                      droppable={column.droppable !== false}
                      pending={!!moves[card.id] && moves[card.id].phase !== 'done'}
                      onClick={onCardClick}
                    >
                      {drawCard(card)}
                    </SortableCard>
                  ))}
                  {cards.length === 0 && (
                    <p className='py-8 text-center text-sm text-muted-foreground'>{t('business.kanban.empty')}</p>
                  )}
                </ColumnDropZone>
              </SortableContext>
              {column.hasMore && onLoadMore && (
                <Button
                  variant='ghost'
                  size='sm'
                  className='mt-2 w-full'
                  data-testid='kanban-load-more'
                  disabled={loading[column.id]}
                  onClick={() => void loadMore(column.id)}
                >
                  {loading[column.id] ? t('business.kanban.loadingMore') : t('business.kanban.loadMore')}
                </Button>
              )}
            </>
          )
          if (flush) {
            return (
              <div
                key={column.id}
                role='group'
                aria-label={column.title}
                className={cn(
                  'flex h-full flex-col bg-muted/30',
                  width,
                  i < lanes.length - 1 && 'border-r'
                )}
              >
                <div className='sticky top-0 z-10 shrink-0 border-b bg-background'>
                  {!renderColumnHeader && column.color && (
                    <div aria-hidden='true' className='h-[3px]' style={{ backgroundColor: column.color }} />
                  )}
                  <div className='flex flex-col gap-1 px-3 py-2'>{header}</div>
                </div>
                <div className='min-h-0 flex-1 overflow-y-auto p-2'>{body}</div>
              </div>
            )
          }
          return (
            <div key={column.id} role='group' aria-label={column.title} className={width}>
              <Card>
                <CardHeader className='pb-3'>{header}</CardHeader>
                <CardContent className='max-h-[70vh] overflow-y-auto'>{body}</CardContent>
              </Card>
            </div>
          )
        })}
      </div>

      <DragOverlay>
        {activeCard && (
          // the overlay's box already has the width of the card picked up
          <Card className={cn(fit ? 'w-full' : 'w-80', 'opacity-90')}>
            <CardContent className='p-3'>
              {renderCard ? renderCard(activeCard) : <h4 className='font-semibold text-sm'>{(activeCard as KanbanCard).title}</h4>}
            </CardContent>
          </Card>
        )}
      </DragOverlay>
    </DndContext>
  )
}
