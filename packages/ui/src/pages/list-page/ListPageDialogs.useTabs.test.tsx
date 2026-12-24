import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ComponentProps } from 'react'

// `form.useTabs` is the default of both form dialogs; `dialogs.<x>.useTabs` wins over it.
const seen = vi.hoisted(() => ({
  edit: undefined as Record<string, unknown> | undefined,
  create: undefined as Record<string, unknown> | undefined,
}))
vi.mock('../../components/dialog/edit-dialog', () => ({
  EditDialog: (props: Record<string, unknown>) => {
    seen.edit = props
    return <div data-testid='edit-dialog' />
  },
}))
vi.mock('../../components/dialog/create-dialog', () => ({
  CreateDialog: (props: Record<string, unknown>) => {
    seen.create = props
    return <div data-testid='create-dialog' />
  },
}))

async function renderDialogs(
  dialogs: Record<string, unknown>,
  form: Record<string, unknown>,
  open: 'edit' | 'create'
) {
  const { render, screen } = await import('../../test/test-utils')
  const { ListPageDialogs } = await import('./ListPageDialogs')
  const props = {
    dialogs,
    mutations: {},
    form,
    formSections: [],
    actionsConfig: undefined,
    editDialogOpen: open === 'edit',
    setEditDialogOpen: vi.fn(),
    selectedEntityId: '7',
    fetchActionWrapper: vi.fn(),
    updateSubmitValues: vi.fn(),
    handleEditDialogSuccess: vi.fn(),
    viewDialogOpen: false,
    setViewDialogOpen: vi.fn(),
    selectedViewEntityId: null,
    handleViewDialogEdit: vi.fn(),
    handleViewDialogDelete: vi.fn(),
    createDialogOpen: open === 'create',
    setCreateDialogOpen: vi.fn(),
    createSubmitValues: vi.fn(),
    handleRefresh: vi.fn(),
  } as unknown as ComponentProps<typeof ListPageDialogs>
  render(<ListPageDialogs {...props} />)
  await screen.findByTestId(`${open}-dialog`)
}

describe('ListPageDialogs → useTabs', () => {
  beforeEach(() => {
    seen.edit = undefined
    seen.create = undefined
  })

  it('honors form.useTabs in the edit dialog', async () => {
    await renderDialogs({ edit: { title: 'Editar' } }, { sections: [], useTabs: true }, 'edit')
    expect(seen.edit?.useTabs).toBe(true)
  })

  it('honors form.useTabs in the create dialog', async () => {
    await renderDialogs({ create: { title: 'Novo' } }, { sections: [], useTabs: true }, 'create')
    expect(seen.create?.useTabs).toBe(true)
  })

  it('dialogs.<x>.useTabs wins over form.useTabs', async () => {
    await renderDialogs({ edit: { title: 'Editar', useTabs: false } }, { sections: [], useTabs: true }, 'edit')
    expect(seen.edit?.useTabs).toBe(false)
  })

  it('neither set: the dialog decides (undefined)', async () => {
    await renderDialogs({ edit: { title: 'Editar' } }, { sections: [] }, 'edit')
    expect(seen.edit?.useTabs).toBeUndefined()
  })
})

describe('ListPageDialogs → submitText', () => {
  it.each(['create', 'edit'] as const)('dialogs.%s.submitText labels the submit button', async mode => {
    await renderDialogs({ [mode]: { title: 'Order', submitText: 'Send order' } }, { sections: [] }, mode)
    expect(seen[mode]?.submitText).toBe('Send order')
  })
})
