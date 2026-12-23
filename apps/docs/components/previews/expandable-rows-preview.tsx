'use client'

import { useEffect, useState } from 'react'
import { Button, InfiniteList, SubRow, type InfiniteListProps } from '@telamonjs/ui'
import { ComponentPreview } from '../component-preview'

interface Order {
  id: string
  number: string
  customer: string
  itemCount: number
  total: number
}

const orders: Order[] = Array.from({ length: 40 }, (_, i) => ({
  id: String(i + 1),
  number: `ORD-${1040 - i}`,
  customer: ['Acme', 'Globex', 'Initech', 'Umbrella'][i % 4],
  itemCount: i % 5,
  total: (i % 5) * 120,
}))

const orderColumns: InfiniteListProps<Order>['columns'] = [
  { accessorKey: 'number', header: 'Order' },
  { accessorKey: 'customer', header: 'Customer' },
  { accessorKey: 'itemCount', header: 'Items' },
  { accessorKey: 'total', header: 'Total', cell: ({ row }) => `$${row.original.total}` },
]

/** Stands for a `useQuery`: the data arrives a moment after the row opens. */
function useLoaded() {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 600)
    return () => clearTimeout(timer)
  }, [])
  return loaded
}

function OrderItems({ order }: { order: Order }) {
  if (!useLoaded()) return <p className='text-sm text-muted-foreground'>Loading items…</p>
  return (
    <ul className='divide-y rounded-md border bg-card px-3 text-sm'>
      {Array.from({ length: order.itemCount }, (_, i) => (
        <li key={i} className='flex items-center justify-between gap-3 py-2'>
          <span>Item {i + 1}</span>
          <Button variant='outline' size='sm' data-testid='replace-item'>
            Replace
          </Button>
        </li>
      ))}
    </ul>
  )
}

const CONTENT_CODE = `import { InfiniteList } from '@telamonjs/ui'

<InfiniteList
  columns={columns}
  data={orders}
  {...listProps}
  expand={{
    canExpand: order => order.itemCount > 0,
    // mounted when the row opens: its useQuery loads then
    render: order => <OrderItems order={order} />,
  }}
/>`

export function ExpandContentPreview() {
  return (
    <ComponentPreview code={CONTENT_CODE}>
      <div className='flex h-96 w-full flex-col text-left'>
        <InfiniteList<Order>
          columns={orderColumns}
          data={orders}
          total={orders.length}
          isLoading={false}
          isFetchingNextPage={false}
          hasNextPage={false}
          fetchNextPage={() => {}}
          rowLabel={order => order.number}
          mobileCards
          expand={{
            canExpand: order => order.itemCount > 0,
            render: order => <OrderItems order={order} />,
          }}
        />
      </div>
    </ComponentPreview>
  )
}

interface Item {
  id: string
  name: string
  place: string
  balance: number
  lots: { code: string; balance: number }[]
}

const items: Item[] = ['Gauze', 'Tape', 'Gloves', 'Masks', 'Syringes', 'Bandages'].map((name, i) => {
  const lots = Array.from({ length: (i % 3) + 1 }, (_, n) => ({ code: `Lot ${10 * i + n + 1}`, balance: 12 * (n + 1) }))
  return {
    id: String(i + 1),
    name,
    place: i % 2 ? 'North' : 'Main',
    balance: lots.reduce((sum, lot) => sum + lot.balance, 0),
    lots,
  }
})

const right = (value: number) => <div className='text-right'>{value}</div>
const itemColumns: InfiniteListProps<Item>['columns'] = [
  { accessorKey: 'name', header: 'Item' },
  { accessorKey: 'place', header: 'Place' },
  { accessorKey: 'balance', header: 'Balance', cell: ({ row }) => right(row.original.balance) },
]

const ROWS_CODE = `import { InfiniteList, SubRow } from '@telamonjs/ui'

<InfiniteList
  columns={columns}
  data={items}
  {...listProps}
  expand={{
    layout: 'rows',
    mode: 'single',
    render: item =>
      item.lots.map(lot => (
        <SubRow
          key={lot.code}
          cells={{ name: lot.code, balance: <div className='text-right'>{lot.balance}</div> }}
        />
      )),
  }}
/>`

export function ExpandSubRowsPreview() {
  return (
    <ComponentPreview code={ROWS_CODE}>
      <div className='flex h-80 w-full flex-col text-left'>
        <InfiniteList<Item>
          columns={itemColumns}
          data={items}
          total={items.length}
          isLoading={false}
          isFetchingNextPage={false}
          hasNextPage={false}
          fetchNextPage={() => {}}
          rowLabel={item => item.name}
          mobileCards
          expand={{
            layout: 'rows',
            mode: 'single',
            render: item =>
              item.lots.map(lot => (
                <SubRow key={lot.code} cells={{ name: lot.code, balance: right(lot.balance) }} />
              )),
          }}
        />
      </div>
    </ComponentPreview>
  )
}
