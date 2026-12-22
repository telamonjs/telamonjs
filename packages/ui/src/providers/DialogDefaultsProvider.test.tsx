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
import { CrudEditDialog } from '../components/dialog/crud-edit-dialog'
import { DialogFrame } from '../components/dialog/DialogFrame'
import { SplitDialogFrame } from '../components/dialog/SplitDialogFrame'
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

  describe("headerActionsMode='append'", () => {
    const withAppend = (ui: ReactNode) =>
      render(<DialogDefaultsProvider headerActions={help} headerActionsMode='append'>{ui}</DialogDefaultsProvider>)
    const viewProps = { id: '1', open: true, onOpenChange: vi.fn(), fetchAction: async () => entity, title: 'Record' }

    it("adds the default after the dialog's own actions", async () => {
      withAppend(
        <ViewDialog<Entity>
          {...viewProps}
          headerConfig={{ ...headerConfig, actions: <button type='button'>Open record</button> }}
          renderContent={() => null}
        />
      )
      const own = await screen.findByRole('button', { name: 'Open record' })
      expect(own.nextElementSibling).toBe(screen.getByRole('button', { name: 'help view Alice Alice' }))
    })

    it('null still hides everything; own actions that render nothing keep the default', () => {
      const header = (actions: DialogHeaderConfig<Entity>['actions']) => (
        <DialogDefaultsProvider headerActions={help} headerActionsMode='append'>
          <DialogHeaderContent<Entity> item={entity} mode='view' config={{ ...headerConfig, actions }} />
        </DialogDefaultsProvider>
      )
      const { rerender } = render(header(null))
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      rerender(header(() => null))
      expect(screen.getAllByRole('button')).toHaveLength(1)
      rerender(header(false))
      expect(screen.getAllByRole('button')).toHaveLength(1)
    })

    it('ViewPortalDialog adds it once, as "portal", from the prop and from headerConfig; null hides it', async () => {
      const props = { ...viewProps, sections: portalSections }
      const own = <span>own</span>
      for (const ui of [
        <ViewPortalDialog<Entity> key='a' {...props} actions={own} />,
        <ViewPortalDialog<Entity> key='b' {...props} headerConfig={headerConfig} actions={own} />,
        <ViewPortalDialog<Entity> key='c' {...props} headerConfig={{ ...headerConfig, actions: own }} />,
      ]) {
        const { unmount } = withAppend(ui)
        expect(await screen.findByText('own')).toBeInTheDocument()
        expect(screen.getAllByRole('button', { name: /^help/ }).map(b => b.textContent)).toEqual(['help portal Record Alice'])
        unmount()
      }
      withAppend(<ViewPortalDialog<Entity> {...props} actions={null} />)
      expect(await screen.findByTestId('content-portal-item-a')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^help/ })).not.toBeInTheDocument()
    })

    it('a nested provider keeps the mode unless it sets its own', () => {
      const nested = (mode?: 'replace') => (
        <DialogDefaultsProvider headerActions={help} headerActionsMode='append'>
          <DialogDefaultsProvider headerActions={() => <span>page help</span>} headerActionsMode={mode}>
            <DialogHeaderContent<Entity> item={entity} mode='view' config={{ ...headerConfig, actions: <span>own</span> }} />
          </DialogDefaultsProvider>
        </DialogDefaultsProvider>
      )
      const { rerender } = render(nested())
      expect(screen.getByText('page help')).toBeInTheDocument()
      rerender(nested('replace'))
      expect(screen.queryByText('page help')).not.toBeInTheDocument()
      expect(screen.getByText('own')).toBeInTheDocument()
    })
  })

  describe('helpKey', () => {
    const keyed = vi.fn((ctx: DialogHeaderActionsContext) => (
      <button type='button'>{`help ${ctx.mode} ${ctx.helpKey ?? 'none'}`}</button>
    ))
    const withKeyed = (ui: ReactNode) => render(<DialogDefaultsProvider headerActions={keyed}>{ui}</DialogDefaultsProvider>)
    const view = { id: '1', open: true, onOpenChange: vi.fn(), fetchAction: async () => entity, title: 'Details' }

    it('DialogHeaderContent hands headerConfig.helpKey over', () => {
      withKeyed(<DialogHeaderContent<Entity> item={entity} mode='view' config={{ ...headerConfig, helpKey: 'orders.view' }} />)
      expect(screen.getByRole('button', { name: 'help view orders.view' })).toBeInTheDocument()
    })

    it('ViewDialog: the prop reaches plain and rich headers, and wins over headerConfig.helpKey', async () => {
      const { unmount } = withKeyed(<ViewDialog<Entity> {...view} helpKey='orders.view' renderContent={() => null} />)
      expect(await screen.findByRole('button', { name: 'help view orders.view' })).toBeInTheDocument()
      unmount()
      withKeyed(
        <ViewDialog<Entity>
          {...view}
          helpKey='orders.view'
          headerConfig={{ ...headerConfig, helpKey: 'from-config' }}
          renderContent={() => null}
        />
      )
      expect(await screen.findByRole('button', { name: 'help view orders.view' })).toBeInTheDocument()
    })

    it('ViewDialog without the prop falls back to headerConfig.helpKey', async () => {
      withKeyed(<ViewDialog<Entity> {...view} headerConfig={{ ...headerConfig, helpKey: 'from-config' }} renderContent={() => null} />)
      expect(await screen.findByRole('button', { name: 'help view from-config' })).toBeInTheDocument()
    })

    it('ViewPortalDialog, plain and rich headers', async () => {
      const props = { ...view, sections: portalSections, helpKey: 'assets.view' }
      const { unmount } = withKeyed(<ViewPortalDialog<Entity> {...props} />)
      expect(await screen.findByRole('button', { name: 'help portal assets.view' })).toBeInTheDocument()
      unmount()
      withKeyed(<ViewPortalDialog<Entity> {...props} headerConfig={headerConfig} />)
      expect(await screen.findByRole('button', { name: 'help portal assets.view' })).toBeInTheDocument()
    })

    it('EditDialog and CreateDialog, plain and rich headers', async () => {
      const edit = { id: '1', open: true, onOpenChange: vi.fn(), fetchAction: async () => entity, sections, title: 'Edit', onSubmitValues: vi.fn() }
      const { unmount } = withKeyed(<EditDialog<Entity> {...edit} helpKey='orders.edit' />)
      expect(await screen.findByRole('button', { name: 'help edit orders.edit' })).toBeInTheDocument()
      unmount()
      const u2 = withKeyed(<EditDialog<Entity> {...edit} helpKey='orders.edit' headerConfig={headerConfig} />)
      expect(await screen.findByRole('button', { name: 'help edit orders.edit' })).toBeInTheDocument()
      u2.unmount()
      const create = { open: true, onOpenChange: vi.fn(), sections, title: 'New', onSubmitValues: vi.fn() }
      const u3 = withKeyed(<CreateDialog<Entity> {...create} helpKey='orders.create' />)
      expect(screen.getByRole('button', { name: 'help create orders.create' })).toBeInTheDocument()
      u3.unmount()
      withKeyed(<CreateDialog<Entity> {...create} headerConfig={{ ...headerConfig, title: 'New', helpKey: 'orders.create' }} />)
      expect(screen.getByRole('button', { name: 'help create orders.create' })).toBeInTheDocument()
    })

    it('CrudConfig dialogs.view and dialogs.edit forward it', async () => {
      const config = {
        dialogs: { view: { title: 'Asset', helpKey: 'assets.view', renderContent: () => null }, edit: { title: 'Edit asset', helpKey: 'assets.edit' } },
        mutations: { getForView: async () => entity, getForEdit: async () => entity },
        form: { sections },
      } as never
      const { unmount } = withKeyed(<CrudViewDialog<Entity> config={config} id='1' open onOpenChange={vi.fn()} />)
      expect(await screen.findByRole('button', { name: 'help view assets.view' })).toBeInTheDocument()
      unmount()
      withKeyed(<CrudEditDialog<Entity> config={config} id='1' open onOpenChange={vi.fn()} onSuccess={vi.fn()} />)
      expect(await screen.findByRole('button', { name: 'help edit assets.edit' })).toBeInTheDocument()
    })

    it('without a helpKey the context has none', async () => {
      withKeyed(<ViewDialog<Entity> {...view} renderContent={() => null} />)
      expect(await screen.findByRole('button', { name: 'help view none' })).toBeInTheDocument()
    })
  })

  describe('DialogFrame and SplitDialogFrame', () => {
    const frame = { open: true, onOpenChange: vi.fn(), title: 'Route' }
    const ctxOf = () => help.mock.calls.at(-1)?.[0]

    it.each([false, true])('DialogFrame asks with mode "frame" (mobile: %s)', isMobile => {
      mockIsMobile = isMobile
      withDefaults(
        <DialogFrame {...frame} helpKey='routes.edit'>
          <p>body</p>
        </DialogFrame>
      )
      expect(screen.getByRole('button', { name: 'help frame Route none' })).toBeInTheDocument()
      expect(ctxOf()).toEqual({ mode: 'frame', title: 'Route', item: null, helpKey: 'routes.edit' })
    })

    it.each([false, true])('SplitDialogFrame asks with mode "frame" (mobile: %s)', isMobile => {
      mockIsMobile = isMobile
      withDefaults(
        <SplitDialogFrame {...frame} helpKey='routes.map' sidePanel={<p>side</p>}>
          <p>map</p>
        </SplitDialogFrame>
      )
      expect(screen.getByRole('button', { name: 'help frame Route none' })).toBeInTheDocument()
      expect(ctxOf()).toEqual({ mode: 'frame', title: 'Route', item: null, helpKey: 'routes.map' })
    })

    it('own `actions` replace the default; null hides it', () => {
      const { unmount } = withDefaults(
        <DialogFrame {...frame} actions={<span>own</span>}>
          <p>body</p>
        </DialogFrame>
      )
      expect(screen.getByText('own')).toBeInTheDocument()
      unmount()
      withDefaults(
        <SplitDialogFrame {...frame} actions={null} sidePanel={null}>
          <p>map</p>
        </SplitDialogFrame>
      )
      expect(document.querySelector('[data-slot="dialog-header-actions"]')).toBeNull()
      expect(help).not.toHaveBeenCalled()
    })

    it('renderHeader keeps winning: no actions asked', () => {
      withDefaults(
        <DialogFrame {...frame} actions={<span>own</span>} renderHeader={() => <div>custom</div>}>
          <p>body</p>
        </DialogFrame>
      )
      expect(screen.getByText('custom')).toBeInTheDocument()
      expect(screen.queryByText('own')).not.toBeInTheDocument()
      expect(help).not.toHaveBeenCalled()
    })

    it('without a provider nothing changes', () => {
      render(
        <DialogFrame {...frame}>
          <p>body</p>
        </DialogFrame>
      )
      expect(document.querySelector('[data-slot="dialog-header-actions"]')).toBeNull()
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
