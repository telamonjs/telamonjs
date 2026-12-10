/**
 * PermissionMatrix against the REAL Checkbox, Input, Badge and Select primitives.
 */

import { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { msg } from '../../i18n/msg'
import { PermissionMatrix } from './PermissionMatrix'
import type { PermissionMatrixPermission, PermissionMatrixProps, PermissionMatrixRole } from './PermissionMatrix'

expect.extend(axeMatchers)

vi.unmock('../../ui/checkbox')
vi.unmock('../../ui/input')
vi.unmock('../../ui/badge')
vi.unmock('../../ui/select')

const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

const roles: PermissionMatrixRole[] = [
  { id: 'admin', label: 'Admin', system: true },
  { id: 'editor', label: 'Editor' },
  { id: 'viewer', label: 'Viewer' },
]

const permissions: PermissionMatrixPermission[] = [
  { id: 'p1', code: 'posts.read', label: 'Read posts', group: 'posts', description: 'List and open posts' },
  { id: 'p2', code: 'posts.write', group: 'posts' },
  { id: 'p3', code: 'users.read', group: 'users' },
]

/** Controlled harness: granted lives in state, onToggle updates it (sync by default). */
function Harness(props: Partial<PermissionMatrixProps> & { initial?: string[] }) {
  const [set, setSet] = useState(new Set(props.initial ?? ['admin:p1', 'admin:p2', 'admin:p3', 'editor:p1']))
  return (
    <PermissionMatrix
      roles={roles}
      permissions={permissions}
      granted={(r, p) => set.has(`${r}:${p}`)}
      onToggle={(r, p, next) => {
        setSet(prev => {
          const s = new Set(prev)
          if (next) s.add(`${r}:${p}`)
          else s.delete(`${r}:${p}`)
          return s
        })
      }}
      {...props}
    />
  )
}

const cell = (permission: string, role: string) =>
  screen.getByRole('checkbox', { name: `${permission} para ${role}` })

describe('PermissionMatrix', () => {
  describe('Rendering', () => {
    it('renders roles as column headers and permissions grouped by group as rows', () => {
      render(<Harness />)
      const table = screen.getByRole('table', { name: 'Matriz de permissões' })
      const cols = within(table).getAllByRole('columnheader').map(h => h.textContent)
      expect(cols).toEqual(['Permissão', expect.stringContaining('Admin'), 'Editor', 'Viewer'])
      expect(within(table).getByRole('rowheader', { name: 'posts' })).toBeInTheDocument()
      expect(within(table).getByRole('rowheader', { name: 'users' })).toBeInTheDocument()
      expect(screen.getByText('Read posts')).toBeInTheDocument()
      expect(screen.getByText('posts.read')).toBeInTheDocument()
      expect(screen.getByText('List and open posts')).toBeInTheDocument()
    })

    it('reflects granted in each cell and badges system roles', () => {
      render(<Harness />)
      expect(cell('Read posts', 'Editor')).toBeChecked()
      expect(cell('posts.write', 'Editor')).not.toBeChecked()
      expect(screen.getByText('Sistema')).toBeInTheDocument()
    })

    it('shows a per-permission badge next to its name', () => {
      render(
        <Harness
          permissions={[{ id: 'p1', code: 'posts.read', label: 'Read posts', group: 'posts', badge: 'Read' }]}
        />
      )
      expect(screen.getByText('Read')).toBeInTheDocument()
    })

    it('resolves I18nText labels (roles, permissions, group labels)', () => {
      render(
        <PermissionMatrix
          roles={[{ id: 'r', label: msg('telamonjs.common.edit') }]}
          permissions={[{ id: 'p', code: 'x.y', label: msg('telamonjs.common.view'), group: 'g' }]}
          groupLabels={{ g: msg('telamonjs.common.details') }}
          granted={() => false}
        />
      )
      expect(screen.getByRole('columnheader', { name: 'Editar' })).toBeInTheDocument()
      expect(screen.getByRole('rowheader', { name: 'Detalhes' })).toBeInTheDocument()
      expect(cell('Visualizar', 'Editar')).toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('toggles a cell through onToggle with the next value', async () => {
      const onToggle = vi.fn()
      render(<Harness onToggle={onToggle} />)
      await userEvent.click(cell('posts.write', 'Editor'))
      expect(onToggle).toHaveBeenCalledWith('editor', 'p2', true)
      await userEvent.click(cell('Read posts', 'Editor'))
      expect(onToggle).toHaveBeenCalledWith('editor', 'p1', false)
    })

    it('is keyboard operable (Tab to a cell, Space toggles)', async () => {
      render(<Harness />)
      const box = cell('posts.write', 'Viewer')
      box.focus()
      await userEvent.keyboard(' ')
      await waitFor(() => expect(cell('posts.write', 'Viewer')).toBeChecked())
    })

    it('selects every permission of a group for a role, then clears it', async () => {
      const onToggle = vi.fn()
      render(<Harness onToggle={onToggle} />)
      const group = screen.getByRole('checkbox', { name: 'Todas as permissões de posts para Editor' })
      expect(group).toHaveAttribute('aria-checked', 'mixed')
      await userEvent.click(group)
      // only the cell that differs is toggled
      expect(onToggle.mock.calls).toEqual([['editor', 'p2', true]])
    })

    it('a fully granted group unchecks every cell of it', async () => {
      render(<Harness initial={['viewer:p1', 'viewer:p2']} />)
      const group = screen.getByRole('checkbox', { name: 'Todas as permissões de posts para Viewer' })
      expect(group).toBeChecked()
      await userEvent.click(group)
      await waitFor(() => expect(cell('Read posts', 'Viewer')).not.toBeChecked())
      expect(cell('posts.write', 'Viewer')).not.toBeChecked()
    })

    it('filters permissions by code, label, description or group', async () => {
      render(<Harness />)
      const search = screen.getByRole('searchbox', { name: 'Buscar permissão' })
      await userEvent.type(search, 'open posts')
      expect(screen.getByText('Read posts')).toBeInTheDocument()
      expect(screen.queryByText('posts.write')).not.toBeInTheDocument()
      expect(screen.queryByRole('rowheader', { name: 'users' })).not.toBeInTheDocument()
      await userEvent.clear(search)
      await userEvent.type(search, 'USERS')
      expect(screen.getByText('users.read')).toBeInTheDocument()
      expect(screen.queryByText('Read posts')).not.toBeInTheDocument()
    })

    it('group select-all only touches the permissions left by the search', async () => {
      const onToggle = vi.fn()
      render(<Harness onToggle={onToggle} initial={[]} />)
      await userEvent.type(screen.getByRole('searchbox'), 'write')
      await userEvent.click(screen.getByRole('checkbox', { name: 'Todas as permissões de posts para Viewer' }))
      expect(onToggle.mock.calls).toEqual([['viewer', 'p2', true]])
    })
  })

  describe('State Management', () => {
    it('async onToggle: optimistic value and a busy, disabled cell until it resolves', async () => {
      let resolve!: () => void
      const onToggle = vi.fn(() => new Promise<void>(r => (resolve = r)))
      render(<Harness onToggle={onToggle} />)
      await userEvent.click(cell('posts.write', 'Editor'))
      const box = cell('posts.write', 'Editor')
      expect(box).toBeChecked()
      expect(box).toBeDisabled()
      expect(box.closest('td')).toHaveAttribute('aria-busy', 'true')
      resolve()
      await waitFor(() => expect(cell('posts.write', 'Editor')).toBeEnabled())
    })

    it('async onToggle rejecting: rolls back and toasts the error message', async () => {
      const onToggle = vi.fn(() => Promise.reject(new Error('Forbidden')))
      render(<Harness onToggle={onToggle} />)
      await userEvent.click(cell('posts.write', 'Editor'))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Forbidden'))
      expect(cell('posts.write', 'Editor')).not.toBeChecked()
      expect(cell('posts.write', 'Editor')).toBeEnabled()
    })

    it('falls back to the localized error when the rejection has no message', async () => {
      render(<Harness onToggle={() => Promise.reject(new Error(''))} />)
      await userEvent.click(cell('posts.write', 'Editor'))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Não foi possível atualizar a permissão.'))
    })

    it('a failing group toggle toasts once', async () => {
      render(<Harness initial={[]} onToggle={() => Promise.reject(new Error('Nope'))} />)
      await userEvent.click(screen.getByRole('checkbox', { name: 'Todas as permissões de posts para Viewer' }))
      await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    })
  })

  describe('Edge Cases', () => {
    it('system roles are read-only by default', () => {
      render(<Harness />)
      expect(cell('Read posts', 'Admin')).toBeDisabled()
      expect(screen.getByRole('checkbox', { name: 'Todas as permissões de posts para Admin' })).toBeDisabled()
      expect(cell('Read posts', 'Editor')).toBeEnabled()
    })

    it('readOnly as a function decides per role (overrides the system default)', () => {
      render(<Harness readOnly={roleId => roleId === 'viewer'} />)
      expect(cell('Read posts', 'Admin')).toBeEnabled()
      expect(cell('Read posts', 'Viewer')).toBeDisabled()
    })

    it('readOnly={true} or no onToggle disables every cell', () => {
      const { unmount } = render(<Harness readOnly />)
      expect(screen.getAllByRole('checkbox').every(b => (b as HTMLButtonElement).disabled)).toBe(true)
      unmount()
      render(<PermissionMatrix roles={roles} permissions={permissions} granted={() => true} />)
      expect(screen.getAllByRole('checkbox').every(b => (b as HTMLButtonElement).disabled)).toBe(true)
    })

    it('shows the empty message when nothing matches', async () => {
      render(<Harness />)
      await userEvent.type(screen.getByRole('searchbox'), 'zzz')
      expect(screen.getByText('Nenhuma permissão encontrada.')).toBeInTheDocument()
    })

    it('hides the search and the group checkboxes when asked', () => {
      render(<Harness searchable={false} selectAllInGroup={false} />)
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
      expect(screen.queryByRole('checkbox', { name: /Todas as permissões/ })).not.toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(<Harness />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})

const levels = [
  { value: 'own', label: 'Own records' },
  { value: 'unit', label: 'Unit' },
  { value: 'org', label: msg('telamonjs.common.details') },
] as const

const leveled: PermissionMatrixPermission[] = [
  { id: 'p1', code: 'posts.read', label: 'Read posts', group: 'posts', levels: ['own', 'org'] },
  { id: 'p2', code: 'posts.write', group: 'posts', levels: [] },
]

/** Harness with levels in state; onLevelChange updates them (sync by default). */
function LevelHarness({ initial, ...props }: Partial<PermissionMatrixProps> & { initial?: Record<string, string> }) {
  const [map, setMap] = useState<Record<string, string>>(initial ?? { 'editor:p1': 'own' })
  return (
    <Harness
      permissions={leveled}
      initial={['admin:p1', 'editor:p1', 'editor:p2']}
      levels={levels}
      level={(r, p) => map[`${r}:${p}`]}
      onLevelChange={(r, p, l) => setMap(prev => ({ ...prev, [`${r}:${p}`]: l }))}
      {...props}
    />
  )
}

const levelSelect = (permission: string, role: string) =>
  screen.getByRole('combobox', { name: `Nível de ${permission} para ${role}` })

describe('PermissionMatrix levels', () => {
  describe('Rendering', () => {
    it('shows a level select only on granted cells of a permission that takes levels', () => {
      render(<LevelHarness />)
      expect(levelSelect('Read posts', 'Editor')).toHaveTextContent('Own records')
      // posts.write has no levels; viewer does not hold p1
      expect(screen.getAllByRole('combobox')).toHaveLength(1)
      expect(screen.queryByRole('combobox', { name: /Viewer/ })).not.toBeInTheDocument()
    })

    it('lists only the levels the permission allows, in catalog order', async () => {
      render(<LevelHarness />)
      await userEvent.click(levelSelect('Read posts', 'Editor'))
      const options = (await screen.findAllByRole('option')).map(o => o.textContent)
      expect(options).toEqual(['Own records', 'Detalhes'])
    })

    it('keeps the select readable in a narrow column: a minimum width and the full label as its title', () => {
      render(<LevelHarness />)
      const trigger = levelSelect('Read posts', 'Editor')
      expect(trigger.className).toContain('min-w-24')
      expect(trigger).toHaveAttribute('title', 'Own records')
    })

    it('without the levels catalog the cells are plain checkboxes', () => {
      render(<LevelHarness levels={undefined} />)
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      expect(screen.queryByText('Own records')).not.toBeInTheDocument()
    })
  })

  describe('Interactions', () => {
    it('calls onLevelChange with role, permission and the picked level', async () => {
      const onLevelChange = vi.fn()
      render(<LevelHarness onLevelChange={onLevelChange} />)
      await userEvent.click(levelSelect('Read posts', 'Editor'))
      await userEvent.click(await screen.findByRole('option', { name: 'Detalhes' }))
      expect(onLevelChange).toHaveBeenCalledWith('editor', 'p1', 'org')
    })

    it('granting a leveled cell reveals its select', async () => {
      render(<LevelHarness />)
      await userEvent.click(cell('Read posts', 'Viewer'))
      expect(await screen.findByRole('combobox', { name: 'Nível de Read posts para Viewer' })).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('async onLevelChange: optimistic value and a busy, disabled select until it resolves', async () => {
      let resolve!: () => void
      const onLevelChange = vi.fn(() => new Promise<void>(r => (resolve = r)))
      render(<LevelHarness onLevelChange={onLevelChange} />)
      await userEvent.click(levelSelect('Read posts', 'Editor'))
      await userEvent.click(await screen.findByRole('option', { name: 'Detalhes' }))
      const select = levelSelect('Read posts', 'Editor')
      expect(select).toHaveTextContent('Detalhes')
      expect(select).toBeDisabled()
      expect(select.closest('td')).toHaveAttribute('aria-busy', 'true')
      resolve()
      await waitFor(() => expect(levelSelect('Read posts', 'Editor')).toBeEnabled())
    })

    it('async onLevelChange rejecting: rolls back and toasts the error message', async () => {
      toastError.mockClear()
      render(<LevelHarness onLevelChange={() => Promise.reject(new Error('Denied'))} />)
      await userEvent.click(levelSelect('Read posts', 'Editor'))
      await userEvent.click(await screen.findByRole('option', { name: 'Detalhes' }))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Denied'))
      expect(levelSelect('Read posts', 'Editor')).toHaveTextContent('Own records')
      expect(levelSelect('Read posts', 'Editor')).toBeEnabled()
    })
  })

  describe('Edge Cases', () => {
    it('read-only cells show the level as text (system role, readOnly, no onLevelChange)', () => {
      const { unmount } = render(<LevelHarness initial={{ 'admin:p1': 'org', 'editor:p1': 'own' }} />)
      expect(screen.getByText('Detalhes')).toBeInTheDocument()
      expect(screen.getAllByRole('combobox')).toHaveLength(1)
      unmount()
      render(<LevelHarness onLevelChange={undefined} />)
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      expect(screen.getByText('Own records')).toBeInTheDocument()
    })

    it('readOnly={true} turns every select into text', () => {
      render(<LevelHarness readOnly />)
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      expect(screen.getByText('Own records')).toBeInTheDocument()
    })

    it('revoking a cell removes its level control', async () => {
      render(<LevelHarness />)
      await userEvent.click(cell('Read posts', 'Editor'))
      await waitFor(() => expect(screen.queryByRole('combobox')).not.toBeInTheDocument())
      expect(screen.queryByText('Own records')).not.toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations with level selects and level text', async () => {
      const { container } = render(<LevelHarness initial={{ 'admin:p1': 'org', 'editor:p1': 'own' }} />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
