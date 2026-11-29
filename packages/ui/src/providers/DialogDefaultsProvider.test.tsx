import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { ReactNode } from 'react'
import { DialogDefaultsProvider } from './DialogDefaultsProvider'
import type { DialogHeaderActionsContext } from './DialogDefaultsProvider'
import { DialogHeaderContent } from '../components/dialog/DialogHeaderContent'
import { CreateDialog } from '../components/dialog/create-dialog'
import { EditDialog } from '../components/dialog/edit-dialog'
import { ViewDialog } from '../components/dialog/view-dialog'
import { ViewPortalDialog } from '../components/dialog/view-portal-dialog'
import { CrudViewDialog } from '../components/dialog/crud-view-dialog'
import type { FormSection } from '../components/forms/AdminForm'
import type { DialogHeaderConfig } from '../types/dialog-header'

expect.extend(axeMatchers)

let mockIsMobile = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/test',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('../components/forms/validators/config-validator', () => ({
  logValidationResult: vi.fn(),
  validateFormSections: vi.fn(() => true),
}))

interface Entity extends Record<string, unknown> {
  id: string
  name: string
}
const entity: Entity = { id: '1', name: 'Alice' }
const sections: FormSection[] = [{ label: 'Data', fields: [{ name: 'name', label: 'Name', type: 'text' }] }]
const headerConfig: DialogHeaderConfig<Entity> = { icon: 'User', iconColor: 'blue', title: e => e.name }

const help = vi.fn((ctx: DialogHeaderActionsContext) => (
  <button type='button'>{`help ${ctx.mode} ${ctx.title} ${(ctx.item as Entity | null)?.name ?? 'none'}`}</button>
))
const withDefaults = (ui: ReactNode) => render(<DialogDefaultsProvider headerActions={help}>{ui}</DialogDefaultsProvider>)
const portalSections = (d: Entity) => [{ value: 'a', label: 'A', icon: 'User', content: <p>{d.name}</p> }]

beforeEach(() => {
  mockIsMobile = false
  help.mockClear()
})

describe('DialogDefaultsProvider', () => {
  describe('Rendering', () => {
    it('DialogHeaderContent renders the default with what the header knows', () => {
      withDefaults(<DialogHeaderContent<Entity> item={entity} mode='view' config={headerConfig} />)
      expect(screen.getByRole('button', { name: 'help view Alice Alice' })).toBeInTheDocument()
    })

    it('CreateDialog: plain and rich headers (no item)', () => {
      const { unmount } = withDefaults(
        <CreateDialog<Entity> open onOpenChange={vi.fn()} sections={sections} title='New' onSubmitValues={vi.fn()} />
      )
      expect(screen.getByRole('button', { name: 'help create New none' })).toBeInTheDocument()
      unmount()
      withDefaults(
        <CreateDialog<Entity>
          open
          onOpenChange={vi.fn()}
          sections={sections}
          title='New'
          headerConfig={{ ...headerConfig, title: 'New' }}
          onSubmitValues={vi.fn()}
        />
      )
      expect(screen.getByRole('button', { name: 'help create New none' })).toBeInTheDocument()
    })

    it('CreateDialog on mobile (Sheet) renders the default too', () => {
      mockIsMobile = true
      withDefaults(<CreateDialog<Entity> open onOpenChange={vi.fn()} sections={sections} title='New' onSubmitValues={vi.fn()} />)
      expect(screen.getByRole('button', { name: 'help create New none' })).toBeInTheDocument()
    })

    it('EditDialog: plain header gets the fetched record', async () => {
      withDefaults(
        <EditDialog<Entity>
          id='1'
          open
          onOpenChange={vi.fn()}
          fetchAction={async () => entity}
          sections={sections}
          title={e => `Edit ${e.name}`}
          onSubmitValues={vi.fn()}
        />
      )
      expect(await screen.findByRole('button', { name: 'help edit Edit Alice Alice' })).toBeInTheDocument()
    })

    it('ViewDialog: plain and rich headers', async () => {
      const { unmount } = withDefaults(
        <ViewDialog<Entity> id='1' open onOpenChange={vi.fn()} fetchAction={async () => entity} title='Details' renderContent={() => null} />
      )
      expect(await screen.findByRole('button', { name: 'help view Details Alice' })).toBeInTheDocument()
      unmount()
      withDefaults(
        <ViewDialog<Entity>
          id='1'
          open
          onOpenChange={vi.fn()}
          fetchAction={async () => entity}
          title='Details'
          headerConfig={headerConfig}
          renderContent={() => null}
        />
      )
      expect(await screen.findByRole('button', { name: 'help view Alice Alice' })).toBeInTheDocument()
    })

    it('ViewPortalDialog asks with mode "portal", plain and rich headers', async () => {
      const props = { id: '1', open: true, onOpenChange: vi.fn(), fetchAction: async () => entity, title: 'Record', sections: portalSections }
      const { unmount } = withDefaults(<ViewPortalDialog<Entity> {...props} />)
      expect(await screen.findByRole('button', { name: 'help portal Record Alice' })).toBeInTheDocument()
      unmount()
      withDefaults(<ViewPortalDialog<Entity> {...props} headerConfig={headerConfig} />)
      expect(await screen.findByRole('button', { name: 'help portal Record Alice' })).toBeInTheDocument()
    })

    it('a CrudConfig portal view dialog renders it', async () => {
      withDefaults(
        <CrudViewDialog<Entity>
          config={{ dialogs: { view: { title: 'Asset', portal: { sections: portalSections } } }, mutations: { getForView: async () => entity }, form: {} } as never}
          id='1'
          open
          onOpenChange={vi.fn()}
        />
      )
      expect(await screen.findByRole('button', { name: 'help portal Asset Alice' })).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('DialogHeaderConfig.actions replaces the default; null hides it', () => {
      const { rerender } = withDefaults(
        <DialogHeaderContent<Entity> item={entity} mode='view' config={{ ...headerConfig, actions: <span>own</span> }} />
      )
      expect(screen.getByText('own')).toBeInTheDocument()
      expect(help).not.toHaveBeenCalled()
      rerender(
        <DialogDefaultsProvider headerActions={help}>
          <DialogHeaderContent<Entity> item={entity} mode='view' config={{ ...headerConfig, actions: null }} />
        </DialogDefaultsProvider>
      )
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('ViewPortalDialog `actions` replaces the default in both headers', async () => {
      const props = { id: '1', open: true, onOpenChange: vi.fn(), fetchAction: async () => entity, title: 'Record', sections: portalSections }
      const { unmount } = withDefaults(<ViewPortalDialog<Entity> {...props} actions={e => <span>{`own ${e?.name}`}</span>} />)
      expect(await screen.findByText('own Alice')).toBeInTheDocument()
      unmount()
      withDefaults(<ViewPortalDialog<Entity> {...props} headerConfig={headerConfig} actions={<span>own</span>} />)
      expect(await screen.findByText('own')).toBeInTheDocument()
      expect(help).not.toHaveBeenCalled()
    })

    it('headerConfig.actions wins over the ViewPortalDialog `actions` prop', async () => {
      withDefaults(
        <ViewPortalDialog<Entity>
          id='1'
          open
          onOpenChange={vi.fn()}
          fetchAction={async () => entity}
          title='Record'
          sections={portalSections}
          headerConfig={{ ...headerConfig, actions: <span>config</span> }}
          actions={<span>prop</span>}
        />
      )
      expect(await screen.findByText('config')).toBeInTheDocument()
      expect(screen.queryByText('prop')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('without a provider no actions container renders', async () => {
      const { container } = render(<DialogHeaderContent<Entity> item={entity} mode='view' config={headerConfig} />)
      expect(container.querySelector('[data-slot="dialog-header-actions"]')).toBeNull()
      render(<ViewDialog<Entity> id='1' open onOpenChange={vi.fn()} fetchAction={async () => entity} title='Details' renderContent={() => <p>body</p>} />)
      await screen.findByText('body')
      expect(document.querySelector('[data-slot="dialog-header-actions"]')).toBeNull()
    })

    it('a custom renderHeader is left alone', async () => {
      withDefaults(
        <ViewDialog<Entity>
          id='1'
          open
          onOpenChange={vi.fn()}
          fetchAction={async () => entity}
          title='Details'
          renderHeader={() => <div>custom</div>}
          renderContent={() => null}
        />
      )
      await screen.findByText('custom')
      expect(help).not.toHaveBeenCalled()
    })
  })

  describe('Interactions', () => {
    it('the default action is clickable inside a dialog', async () => {
      mockIsMobile = true // real Radix Sheet, not the global Dialog mock
      const onClick = vi.fn()
      render(
        <DialogDefaultsProvider headerActions={() => <button type='button' onClick={onClick}>Help</button>}>
          <CreateDialog<Entity> open onOpenChange={vi.fn()} sections={sections} title='New' onSubmitValues={vi.fn()} />
        </DialogDefaultsProvider>
      )
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Help' }))
      expect(onClick).toHaveBeenCalledOnce()
    })
  })

  describe('Accessibility', () => {
    it('a plain header with the default has no axe violations', async () => {
      mockIsMobile = true // real Radix Sheet, not the global Dialog mock
      withDefaults(<CreateDialog<Entity> open onOpenChange={vi.fn()} sections={sections} title='New' onSubmitValues={vi.fn()} />)
      expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
    })
  })
})
