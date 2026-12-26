import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CrudEditDialog } from './crud-edit-dialog'

const seen = vi.hoisted(() => ({ props: undefined as Record<string, unknown> | undefined }))
vi.mock('./edit-dialog', () => ({
  EditDialog: (props: Record<string, unknown>) => {
    seen.props = props
    return <div data-testid='edit-dialog' />
  },
}))

type Row = { id: string; nome: string }
const sections = [{ label: 'Dados', fields: [{ name: 'nome', label: 'Nome', type: 'text' }] }]
const headerConfig = { icon: 'Settings', title: (r: Row) => r.nome }

describe('CrudEditDialog', () => {
  beforeEach(() => {
    seen.props = undefined
  })

  it('opens the edit dialog the config declares: form, dialogs.edit and the mutations', async () => {
    const getForEdit = vi.fn().mockResolvedValue({ id: '3', nome: 'A' })
    const mutationFn = vi.fn().mockResolvedValue({ success: true, message: 'ok' })
    const validation = { parse: vi.fn() }
    render(
      <CrudEditDialog<Row>
        config={
          {
            dialogs: { edit: { title: 'Editar', headerConfig, size: 'lg', lockedFields: ['nome'] } },
            mutations: { getForEdit, update: { mutationFn } },
            form: { sections, validation, useTabs: true, sectionTitles: 'always' },
          } as never
        }
        id='3'
        open
        onOpenChange={vi.fn()}
      />
    )
    expect(await screen.findByTestId('edit-dialog')).toBeInTheDocument()
    const p = seen.props!
    expect(p.sections).toEqual(sections)
    expect(p.validation).toBe(validation)
    expect(p.title).toBe('Editar')
    expect(p.headerConfig).toBe(headerConfig)
    expect(p.size).toBe('lg')
    expect(p.lockedFields).toEqual(['nome'])
    // dialogs.edit.useTabs unset: form.useTabs
    expect(p.useTabs).toBe(true)
    expect(p.sectionTitles).toBe('always')

    await (p.fetchAction as (id: string) => Promise<unknown>)('3')
    expect(getForEdit).toHaveBeenCalledWith('3')
    const result = await (p.onSubmitValues as (v: unknown, c: { id: string }) => Promise<unknown>)(
      { nome: 'B' },
      { id: '3' }
    )
    expect(mutationFn).toHaveBeenCalledWith({ id: '3', data: { nome: 'B' } })
    expect(result).toEqual({ success: true, message: 'ok' })
  })

  it('dialogs.edit.useTabs wins over form.useTabs', async () => {
    render(
      <CrudEditDialog<Row>
        config={{ dialogs: { edit: { title: 'Editar', useTabs: false } }, mutations: {}, form: { sections, useTabs: true } } as never}
        id='3'
        open
        onOpenChange={vi.fn()}
      />
    )
    await screen.findByTestId('edit-dialog')
    expect(seen.props?.useTabs).toBe(false)
  })

  it('renders nothing without dialogs.edit', () => {
    const { container } = render(
      <CrudEditDialog<Row> config={{ dialogs: {}, mutations: {}, form: { sections } } as never} id='3' open onOpenChange={vi.fn()} />
    )
    expect(container).toBeEmptyDOMElement()
  })
})
