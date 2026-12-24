import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { ListPageTable } from './ListPageTable'
import type { ListConfig } from '../../types/crud'
import type { BulkAction } from '../../data/BulkActionsToolbar'
import type { DataTableActionsConfig } from '../../types/actions'
import type { DataTableReorder } from '../../data/datatable/types'
import { PermissionsProvider } from '../../providers/PermissionsProvider'

const tableColumns = vi.hoisted(() => ({
  ids: [] as string[],
  bulk: [] as BulkAction<unknown>[],
  reorder: undefined as DataTableReorder<unknown> | undefined,
  expand: undefined as unknown,
}))
vi.mock('../../data/DataTable', () => ({
  DataTable: ({
    columns,
    bulkActions,
    reorder,
    expand,
  }: {
    expand?: unknown
    columns: { id: string }[]
    bulkActions?: BulkAction<unknown>[]
    reorder?: DataTableReorder<unknown>
  }) => {
    tableColumns.ids = columns.map(c => c.id)
    tableColumns.bulk = bulkActions ?? []
    tableColumns.reorder = reorder
    tableColumns.expand = expand
    return <table />
  },
}))
const infiniteProps = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))
vi.mock('../../data/InfiniteList', () => ({
  InfiniteList: (props: Record<string, unknown>) => {
    infiniteProps.current = props
    return <div />
  },
}))

describe('ListPageTable embedded scroll container', () => {
  it('is a focusable named region', () => {
    render(
      <ListPageTable
        list={{ columns: [] } as unknown as ListConfig<unknown>}
        data={[]}
        total={0}
        loading={false}
        error={undefined}
        tableId='t'
        page={1}
        pageSize={10}
        isServerSidePagination={false}
        filterOptions={{}}
        enableBulkActions={false}
        bulkActions={[]}
        headerActions={[]}
        embedded
        isInfiniteScroll={false}
        infiniteQuery={{} as never}
        hasCreateDialog={false}
        onRowClick={undefined}
        actionsConfig={undefined}
        onRefresh={async () => {}}
        onAdd={() => {}}
      />
    )
    const region = screen.getByRole('region', { name: 'Lista de registros' })
    expect(region).toHaveAttribute('tabindex', '0')
  })

  it('leaves meta.exportOnly columns out of the table', () => {
    render(
      <ListPageTable
        list={
          {
            columns: [
              { id: 'nome', header: 'Nome' },
              { id: 'cnpj', header: 'CNPJ', meta: { exportOnly: true } },
            ],
          } as unknown as ListConfig<unknown>
        }
        data={[]}
        total={0}
        loading={false}
        error={undefined}
        tableId='t'
        page={1}
        pageSize={10}
        isServerSidePagination={false}
        filterOptions={{}}
        enableBulkActions={false}
        bulkActions={[]}
        headerActions={[]}
        isInfiniteScroll={false}
        infiniteQuery={{} as never}
        hasCreateDialog={false}
        onRowClick={undefined}
        actionsConfig={undefined}
        onRefresh={async () => {}}
        onAdd={() => {}}
      />
    )
    expect(tableColumns.ids).toEqual(['nome'])
  })
})

describe('ListPageTable bulk actions', () => {
  function renderBulk(
    bulkActions: BulkAction<unknown>[],
    {
      actionsConfig,
      onRefresh = vi.fn(async () => {}),
      can,
    }: {
      actionsConfig?: DataTableActionsConfig<unknown>
      onRefresh?: () => Promise<void>
      can?: (perm: string) => boolean
    } = {}
  ) {
    const table = (
      <ListPageTable
        list={{ columns: [] } as unknown as ListConfig<unknown>}
        data={[]}
        total={0}
        loading={false}
        error={undefined}
        tableId='t'
        page={1}
        pageSize={10}
        isServerSidePagination={false}
        filterOptions={{}}
        enableBulkActions
        bulkActions={bulkActions}
        headerActions={[]}
        isInfiniteScroll={false}
        infiniteQuery={{} as never}
        hasCreateDialog={false}
        onRowClick={undefined}
        actionsConfig={actionsConfig}
        onRefresh={onRefresh}
        onAdd={() => {}}
      />
    )
    render(can ? <PermissionsProvider can={can}>{table}</PermissionsProvider> : table)
    return { onRefresh, ids: () => tableColumns.bulk.map(a => a.id) }
  }

  it('drops an action the actionsConfig.can denies, and the resolved permission', () => {
    const { ids } = renderBulk(
      [
        { id: 'pay', label: 'Pay', permission: 'invoices.pay', handler: vi.fn() },
        { id: 'void', label: 'Void', permission: ['invoices.admin', 'invoices.void'], handler: vi.fn() },
      ],
      { actionsConfig: { can: perm => perm === 'invoices.void' } }
    )
    expect(ids()).toEqual(['void'])
    expect(tableColumns.bulk[0].permission).toBeUndefined()
  })

  it('the config checker wins over the PermissionsProvider', () => {
    const { ids } = renderBulk([{ id: 'pay', label: 'Pay', permission: 'invoices.pay', handler: vi.fn() }], {
      actionsConfig: { can: () => true },
      can: () => false,
    })
    expect(ids()).toEqual(['pay'])
  })

  it('falls back to the PermissionsProvider without a config checker', () => {
    const { ids } = renderBulk([{ id: 'pay', label: 'Pay', permission: 'invoices.pay', handler: vi.fn() }], {
      can: () => false,
    })
    expect(ids()).toEqual([])
  })

  it('refreshes after a run, and again after undo', async () => {
    const undo = vi.fn(async () => {})
    const { onRefresh } = renderBulk([
      { id: 'pay', label: 'Pay', handler: async () => ({ batchId: 'b1' }), undo },
    ])
    const [action] = tableColumns.bulk

    await expect(action.handler([1])).resolves.toEqual({ batchId: 'b1' })
    expect(onRefresh).toHaveBeenCalledTimes(1)

    await action.undo?.('b1', [1])
    expect(undo).toHaveBeenCalledWith('b1', [1])
    expect(onRefresh).toHaveBeenCalledTimes(2)
  })

  it('does not refresh after a failed run or a rejected undo', async () => {
    const { onRefresh } = renderBulk([
      {
        id: 'pay',
        label: 'Pay',
        handler: async () => ({ success: false }),
        undo: async () => {
          throw new Error('Too late')
        },
      },
    ])
    const [action] = tableColumns.bulk

    await action.handler([1])
    await expect(action.undo?.(undefined, [1])).rejects.toThrow('Too late')
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('does not refresh after a cancelled run', async () => {
    const { onRefresh } = renderBulk([{ id: 'sign', label: 'Sign', handler: async () => ({ cancelled: true }) }])
    await tableColumns.bulk[0].handler([1])
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('an action without undo gets none', () => {
    renderBulk([{ id: 'pay', label: 'Pay', handler: vi.fn() }])
    expect(tableColumns.bulk[0].undo).toBeUndefined()
  })
})

describe('ListPageTable infinite mobile cards', () => {
  const Card = () => <div />
  const renderInfinite = (list: Partial<ListConfig<unknown>>) =>
    render(
      <ListPageTable
        list={{ columns: [], ...list } as unknown as ListConfig<unknown>}
        data={[]}
        total={0}
        loading={false}
        error={undefined}
        tableId='t'
        page={1}
        pageSize={10}
        isServerSidePagination={false}
        filterOptions={{}}
        enableBulkActions={false}
        bulkActions={[]}
        headerActions={[]}
        cardComponent={Card}
        embedded={false}
        isInfiniteScroll
        infiniteQuery={{ data: [], total: 0 } as never}
        hasCreateDialog={false}
        onRowClick={undefined}
        actionsConfig={undefined}
        onRefresh={async () => {}}
        onAdd={() => {}}
      />
    )

  it('passes list.rowHref to the rows', () => {
    const rowHref = (row: { id: string }) => `/admin/orders/${row.id}`
    renderInfinite({ rowHref } as Partial<ListConfig<unknown>>)
    expect(infiniteProps.current.rowHref).toBe(rowHref)
  })

  it('passes list.groupBy to the rows', () => {
    const groupBy = { key: () => 'a', label: () => 'A' }
    renderInfinite({ groupBy })
    expect(infiniteProps.current.groupBy).toBe(groupBy)
  })

  it('passes list.expand to the rows', () => {
    const expand = { render: () => null }
    renderInfinite({ expand })
    expect(infiniteProps.current.expand).toBe(expand)
  })

  it("list.mobile: 'cards' turns the cards on and passes cardComponent", () => {
    renderInfinite({ mobile: 'cards' })
    expect(infiniteProps.current.mobileCards).toBe(true)
    expect(infiniteProps.current.cardComponent).toBe(Card)
  })

  it('without list.mobile the cards stay off', () => {
    renderInfinite({})
    expect(infiniteProps.current.mobileCards).toBe(false)
  })
})

describe('ListPageTable row label', () => {
  const renderWithTitle = (rowTitle?: (row: { code?: string; nested?: { x: string } }) => string) =>
    render(
      <ListPageTable
        list={{ columns: [] } as unknown as ListConfig<unknown>}
        data={[]}
        total={0}
        loading={false}
        error={undefined}
        tableId='t'
        page={1}
        pageSize={10}
        isServerSidePagination={false}
        filterOptions={{}}
        enableBulkActions={false}
        bulkActions={[]}
        headerActions={[]}
        isInfiniteScroll
        infiniteQuery={{ data: [], total: 0 } as never}
        hasCreateDialog={false}
        onRowClick={vi.fn()}
        rowTitle={rowTitle as never}
        actionsConfig={undefined}
        onRefresh={async () => {}}
        onAdd={() => {}}
      />
    )
  const label = (row: unknown) => (infiniteProps.current.rowLabel as (r: unknown) => string | undefined)(row)

  it('names the row "Abrir <view title>"', () => {
    renderWithTitle(r => r.code!)
    expect(label({ code: 'INV-42' })).toBe('Abrir INV-42')
  })

  it('a title fn that needs fields the list row lacks gives no label instead of throwing', () => {
    renderWithTitle(r => r.nested!.x)
    expect(label({})).toBeUndefined()
  })

  it('no rowTitle, no rowLabel', () => {
    renderWithTitle()
    expect(infiniteProps.current.rowLabel).toBeUndefined()
  })
})

describe('ListPageTable reorder', () => {
  const rows = [{ id: 'a' }, { id: 'b' }]
  const renderReorder = (
    reorder: NonNullable<ListConfig<unknown>['reorder']>,
    {
      total = 2,
      activeFilters = {},
      can,
      onRefresh = vi.fn(async () => {}),
      toolbarFilters,
      expand,
      groupBy,
    }: {
      expand?: ListConfig<unknown>['expand']
      groupBy?: ListConfig<unknown>['groupBy']
      total?: number
      activeFilters?: Record<string, unknown>
      can?: (perm: string) => boolean
      onRefresh?: () => Promise<void>
      toolbarFilters?: Array<{ key: string; label: string }>
    } = {}
  ) => {
    const table = (
      <ListPageTable
        list={{ columns: [], reorder, expand, groupBy, toolbar: toolbarFilters && { filters: toolbarFilters } } as unknown as ListConfig<unknown>}
        data={rows}
        total={total}
        loading={false}
        error={undefined}
        tableId='t'
        page={1}
        pageSize={100}
        isServerSidePagination
        filterOptions={{}}
        enableBulkActions={false}
        bulkActions={[]}
        headerActions={[]}
        isInfiniteScroll={false}
        infiniteQuery={{} as never}
        hasCreateDialog={false}
        onRowClick={undefined}
        actionsConfig={undefined}
        activeFilters={activeFilters}
        onRefresh={onRefresh}
        onAdd={() => {}}
      />
    )
    render(can ? <PermissionsProvider can={can}>{table}</PermissionsProvider> : table)
    return { onRefresh }
  }

  it('hands DataTable a reorder that saves, then refetches the list', async () => {
    const onReorder = vi.fn(async () => {})
    const { onRefresh } = renderReorder({ onReorder })
    await tableColumns.reorder?.onReorder(['b', 'a'])
    expect(onReorder).toHaveBeenCalledWith(['b', 'a'])
    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(tableColumns.reorder?.disabled).toBeUndefined()
  })

  it('no reorder for a user without its permission', () => {
    renderReorder({ onReorder: vi.fn(), permission: 'stages.write' }, { can: () => false })
    expect(tableColumns.reorder).toBeUndefined()
  })

  it('ignores list.groupBy with a warning, as every paginated table does', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderReorder({ onReorder: vi.fn() }, { groupBy: { key: () => 'a', label: () => 'A' } })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`list.groupBy` is ignored'))
    warn.mockRestore()
  })

  it('ignores list.expand with a warning, whoever sees the handles', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const expand = { render: () => null }
    renderReorder({ onReorder: vi.fn(), permission: 'stages.write' }, { can: () => false, expand })
    expect(tableColumns.expand).toBeUndefined()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`expand` is ignored'))
    warn.mockRestore()
  })

  it('an active filter other than `within` turns it off; `within` keeps it on', () => {
    renderReorder({ onReorder: vi.fn(), within: 'pipelineId' }, { activeFilters: { pipelineId: 'p1' } })
    expect(tableColumns.reorder?.disabled).toBeUndefined()
    renderReorder({ onReorder: vi.fn(), within: 'pipelineId' }, { activeFilters: { pipelineId: 'p1', status: 'open' } })
    expect(tableColumns.reorder?.disabled).toBe('Limpe os filtros para ordenar')
  })

  it('rows beyond the loaded ones turn it off', () => {
    renderReorder({ onReorder: vi.fn() }, { total: 30 })
    expect(tableColumns.reorder?.disabled).toBe('Mostre todas as linhas numa página para ordenar')
  })

  it("the config's own reason wins", () => {
    renderReorder({ onReorder: vi.fn(), disabled: 'Filter by pipeline to reorder' }, { total: 30 })
    expect(tableColumns.reorder?.disabled).toBe('Filter by pipeline to reorder')
  })
})
