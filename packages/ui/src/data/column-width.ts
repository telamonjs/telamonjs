import type { CSSProperties } from 'react'

/** A growing column without a `size` never gets narrower than this: the table scrolls sideways instead. */
const MIN_GROW = 128

/** For `useReactTable`: without it TanStack fills every `columnDef.size` with 150. @internal */
export const unsizedColumn = { size: undefined }

/**
 * The style of a column's cells, header included: `size` (px, padding included) fixes the
 * width, `meta.grow` takes what the other columns leave. Both cut a longer content with an
 * ellipsis. Neither set: no style, the column follows its content.
 *
 * In an auto-layout table, `max-width: 0` with `width: 100%` is what lets a cell shrink
 * below its text; `min-width` wins over it.
 * @internal
 */
export function columnWidth({ size, meta }: { size?: number; meta?: unknown }): CSSProperties | undefined {
  const cut = { overflow: 'hidden', textOverflow: 'ellipsis' }
  if ((meta as { grow?: boolean } | undefined)?.grow) {
    return { width: '100%', maxWidth: 0, minWidth: size ?? MIN_GROW, ...cut }
  }
  return size === undefined ? undefined : { width: size, minWidth: size, maxWidth: size, ...cut }
}

export type ColumnAlign = 'left' | 'center' | 'right'

const ALIGN = {
  left: { cell: 'text-left', head: undefined },
  center: { cell: 'text-center', head: 'justify-center' },
  // The sort arrow goes before the text, which then ends where the numbers do
  right: { cell: 'text-right tabular-nums', head: 'flex-row-reverse' },
} as const

/**
 * The classes of `meta.align`: `cell` for the `td` and the `th`, `head` for the flex row with
 * the header's text and its sort arrow.
 * @internal
 */
export function columnAlign({ meta }: { meta?: unknown }): { cell?: string; head?: string } {
  const align = (meta as { align?: ColumnAlign } | undefined)?.align
  return align ? ALIGN[align] : {}
}
