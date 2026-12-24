import { useEffect, useRef, useState } from 'react'
import type { CalendarEvent } from '../CalendarWithEvents'

/** An event shown on another day than the one in `events`. */
interface Move {
  /** Its date in `events` when it was dropped. */
  origin: number
  date: Date
  /** The app is still saving. */
  pending: boolean
}
type Moves = Record<string, Move>

const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  typeof (v as PromiseLike<unknown> | undefined)?.then === 'function'

/** Drops the saved moves that `events` already has. Same object when nothing changes. */
function prune(moves: Moves, events: CalendarEvent[]): Moves {
  const all = Object.entries(moves)
  const kept = all.filter(
    ([id, move]) => move.pending || events.some(e => e.id === id && e.date.getTime() === move.origin)
  )
  return kept.length === all.length ? moves : Object.fromEntries(kept)
}

/**
 * The optimistic half of `onEventDrop`, with the rules of `KanbanBoard`: a promise keeps the event
 * on its new day while it runs and puts it back on a rejection (the app reports the error); after a
 * plain `void`, `events` alone says where it is.
 * @internal
 */
export function useEventMoves(events: CalendarEvent[]) {
  const [moves, setMoves] = useState<Moves>({})

  // adjusted during render, on a new `events`
  const [seenEvents, setSeenEvents] = useState(events)
  if (seenEvents !== events) {
    setSeenEvents(events)
    setMoves(prev => prune(prev, events))
  }
  const latestEvents = useRef(events)
  useEffect(() => {
    latestEvents.current = events
  }, [events])

  const put = (id: string, move: Move | undefined) =>
    setMoves(prev => {
      const { [id]: _, ...others } = prev
      return prune(move ? { ...others, [id]: move } : others, latestEvents.current)
    })

  return {
    dateOf: (event: CalendarEvent) => moves[event.id]?.date ?? event.date,
    isPending: (event: CalendarEvent) => moves[event.id]?.pending === true,
    /** `onMoved` runs right before the event goes to another day, each way. */
    move: (event: CalendarEvent, date: Date, result: unknown, onMoved: () => void) => {
      onMoved()
      if (!isThenable(result)) return
      const previous = moves[event.id]
      const move = { origin: event.date.getTime(), date, pending: true }
      put(event.id, move)
      result.then(
        () => put(event.id, { ...move, pending: false }),
        () => {
          onMoved()
          put(event.id, previous)
        }
      )
    },
  }
}
