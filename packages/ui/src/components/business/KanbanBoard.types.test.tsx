/**
 * Type-level tests for `KanbanBoard`: the card and column types are inferred from `columns`.
 * Type-checked by `pnpm type-check` (`tsconfig.typetest.json`); the runtime assertion only
 * keeps vitest happy.
 */
import { describe, expect, it } from 'vitest'
import { KanbanBoard, type KanbanColumn } from './KanbanBoard'

interface Deal {
  id: string
  name: string
  amountCents: number
}
type Stage = KanbanColumn<Deal> & { isLost: boolean }
const stages: Stage[] = []
const legacy: KanbanColumn[] = []

export const pipeline = (
  <KanbanBoard
    columns={stages}
    renderCard={deal => deal.name}
    getCardLabel={deal => deal.name}
    renderColumnHeader={(stage, deals) => `${stage.isLost} ${deals.length}`}
    columnSummary={{ sum: 'amountCents', format: 'money' }}
    confirmOnDrop={(_from, to, deal) => to.isLost && deal.amountCents > 0}
    onCardMove={async () => {}}
    onLoadMore={async () => {}}
  />
)

// @ts-expect-error -- only numeric fields can be summed
export const textSum = <KanbanBoard columns={stages} columnSummary={{ sum: 'name' }} onCardMove={() => {}} />

// @ts-expect-error -- the card is a Deal, not a KanbanCard
export const wrongCard = <KanbanBoard columns={stages} renderCard={deal => deal.title} onCardMove={() => {}} />

// The original API, unchanged
export const classic = (
  <KanbanBoard columns={legacy} onCardMove={(id, from, to) => void [id, from, to]} onCardClick={card => card.title} />
)

describe('KanbanBoard types', () => {
  it('compiles (see the type assertions above)', () => {
    expect([pipeline, textSum, wrongCard, classic]).toHaveLength(4)
  })
})
