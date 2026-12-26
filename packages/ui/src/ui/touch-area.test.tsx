import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminFormButtons } from '../components/forms/AdminFormButtons'
import { ConfirmActionDialog } from '../components/dialog/confirm-action-dialog'
import { DialogHeaderContent } from '../components/dialog/DialogHeaderContent'
import { ListPageToolbar } from '../pages/list-page/ListPageToolbar'
import type { ListConfig } from '../types/crud'
import { Dialog, DialogContent, DialogTitle } from './dialog'
import { Sheet, SheetContent, SheetTitle } from './sheet'
import { Switch } from './switch'

vi.unmock('./button')
vi.unmock('./switch')
vi.unmock('./dialog')
vi.unmock('./alert-dialog')
vi.unmock('./sheet')
vi.unmock('./badge')

const desktopWidth = window.innerWidth
const setWidth = (width: number) =>
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width })
beforeEach(() => setWidth(390))
afterEach(() => setWidth(desktopWidth))

/** 44px high to touch below md, drawn as it was: jsdom has no layout, the sizes were measured in a browser */
const AREA = ['max-md:after:absolute', 'max-md:after:h-11', 'max-md:after:min-w-11']

describe('controls on a phone', () => {
  describe('Rendering', () => {
    it('the buttons of a form footer are 44px high', () => {
      render(<AdminFormButtons isPending={false} extraLabels={['Save and send']} />)
      for (const button of screen.getAllByRole('button')) expect(button).toHaveClass('h-10', 'max-md:h-11')
    })

    it('the buttons of a confirmation are 44px high', () => {
      render(<ConfirmActionDialog open title='Refuse?' onConfirm={() => {}} />)
      expect(screen.getByTestId('modal-confirm')).toHaveClass('max-md:h-11')
      expect(screen.getByTestId('modal-cancel')).toHaveClass('max-md:h-11')
    })

    it.each<[string, ReactNode]>([
      ['dialog', <Dialog key='d' open><DialogContent><DialogTitle>Order</DialogTitle></DialogContent></Dialog>],
      ['sheet', <Sheet key='s' open><SheetContent><SheetTitle>Order</SheetTitle></SheetContent></Sheet>],
    ])('the X of a %s keeps its drawing and has a larger area', (_, ui) => {
      render(ui)
      const close = screen.getByRole('button', { name: 'Fechar' })
      expect(close).toHaveClass('absolute', 'right-4', 'top-4', ...AREA)
      // `relative` would take it out of the corner
      expect(close).not.toHaveClass('relative')
    })

    it('a switch', () => {
      render(<Switch aria-label='Active' />)
      expect(screen.getByRole('switch')).toHaveClass('h-6', 'w-11', 'relative', ...AREA)
    })

    it('the actions of a dialog header: areas as wide as the gap, so they meet and do not overlap', () => {
      render(
        <DialogHeaderContent
          mode='view'
          item={{ id: '1' }}
          config={{ icon: 'Package', iconColor: 'blue', title: 'Order', actions: <button>Help</button> }}
        />
      )
      expect(screen.getByText('Help').parentElement).toHaveClass(
        'max-md:gap-3',
        'max-md:[&>:is(button,a)]:after:h-11',
        'max-md:[&>:is(button,a)]:after:-inset-x-1.5'
      )
    })

    it('the X of a filter chip', () => {
      render(
        <ListPageToolbar
          list={{} as ListConfig<unknown>}
          localSearch=''
          onSearchChange={vi.fn()}
          toolbarFilters={{}}
          onFilterChange={vi.fn()}
          total={1}
          loading={false}
          isFetching={false}
          showAddButton={false}
          onAdd={vi.fn()}
          onRefresh={vi.fn(async () => undefined)}
          activeFilters={[{ key: 'city', label: 'City: Natal', onRemove: vi.fn() }]}
        />
      )
      expect(screen.getByRole('button', { name: /City: Natal/ })).toHaveClass(
        'relative',
        'max-md:after:-inset-y-3.5',
        'max-md:after:-left-6'
      )
    })
  })
})
