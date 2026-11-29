/**
 * PermissionMatrix `onRoleChange` (replace a role's whole permission set),
 * against the REAL Checkbox, Input and Badge primitives.
 */

import { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { PermissionMatrix } from './PermissionMatrix'
import type { PermissionMatrixPermission, PermissionMatrixRole } from './PermissionMatrix'

expect.extend(axeMatchers)

vi.unmock('../../ui/checkbox')
vi.unmock('../../ui/input')
vi.unmock('../../ui/badge')

const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

const roles: PermissionMatrixRole[] = [
  { id: 'admin', label: 'Admin', system: true },
  { id: 'editor', label: 'Editor' },
]

const permissions: PermissionMatrixPermission[] = [
  { id: 'p1', code: 'posts.read', group: 'posts' },
  { id: 'p2', code: 'posts.write', group: 'posts' },
  { id: 'p3', code: 'users.read', group: 'users' },
]

/** A role → set store; each sync is a deferred the test settles by hand. */
function setup() {
  const calls: { roleId: string; ids: string[]; resolve: () => void; reject: (e: unknown) => void }[] = []
  let commit!: (roleId: string, ids: string[]) => void
  function RoleHarness() {
    const [sets, setSets] = useState<Record<string, string[]>>({ admin: ['p1', 'p2', 'p3'], editor: ['p1'] })
    commit = (roleId, ids) => setSets(prev => ({ ...prev, [roleId]: ids }))
    return (
      <PermissionMatrix
        roles={roles}
        permissions={permissions}
        granted={(r, p) => sets[r]?.includes(p) ?? false}
        readOnly={() => false}
        onRoleChange={(roleId, ids) =>
          new Promise<void>((resolve, reject) =>
            calls.push({
              roleId,
              ids,
              resolve: () => {
                commit(roleId, ids)
                resolve()
              },
              reject,
            })
          )
        }
      />
    )
  }
  const utils = render(<RoleHarness />)
  return { ...utils, calls }
}

const cell = (permission: string, role: string) =>
  screen.getByRole('checkbox', { name: `${permission} para ${role}` })

describe('PermissionMatrix onRoleChange', () => {
  describe('Interactions', () => {
    it('sends the role’s whole new set', async () => {
      const { calls } = setup()
      await userEvent.click(cell('posts.write', 'Editor'))
      expect(calls.map(c => [c.roleId, c.ids])).toEqual([['editor', ['p1', 'p2']]])
    })

    it('a group select-all is one call with the computed set', async () => {
      const { calls } = setup()
      await userEvent.click(screen.getByRole('checkbox', { name: 'Todas as permissões de posts para Editor' }))
      expect(calls.map(c => c.ids)).toEqual([['p1', 'p2']])
    })

    it('readOnly as a function unlocks a system role (it replaces the default system lock)', async () => {
      const { calls } = setup()
      await userEvent.click(cell('posts.read', 'Admin'))
      expect(calls.map(c => [c.roleId, c.ids])).toEqual([['admin', ['p2', 'p3']]])
    })
  })

  describe('State Management', () => {
    it('serializes per role: rapid clicks stay enabled, then the latest set is sent once', async () => {
      const user = userEvent.setup()
      const { calls } = setup()
      await user.click(cell('posts.write', 'Editor'))
      await user.click(cell('users.read', 'Editor'))
      await user.click(cell('posts.read', 'Editor'))
      // one call in flight; the optimistic set already shows every click
      expect(calls).toHaveLength(1)
      expect(cell('posts.read', 'Editor')).not.toBeChecked()
      expect(cell('users.read', 'Editor')).toBeChecked()
      expect(cell('users.read', 'Editor')).toBeEnabled()
      expect(cell('users.read', 'Editor').closest('td')).toHaveAttribute('aria-busy', 'true')

      calls[0]?.resolve()
      await waitFor(() => expect(calls).toHaveLength(2))
      expect(calls[1]?.ids).toEqual(['p2', 'p3'])
      calls[1]?.resolve()
      await waitFor(() => expect(cell('users.read', 'Editor').closest('td')).not.toHaveAttribute('aria-busy'))
      expect(cell('posts.write', 'Editor')).toBeChecked()
      expect(cell('posts.read', 'Editor')).not.toBeChecked()
    })

    it('roles sync independently', async () => {
      const { calls } = setup()
      await userEvent.click(cell('posts.write', 'Editor'))
      await userEvent.click(cell('posts.read', 'Admin'))
      expect(calls.map(c => c.roleId)).toEqual(['editor', 'admin'])
    })

    it('a rejection rolls the role back to granted and toasts the error', async () => {
      const user = userEvent.setup()
      const { calls } = setup()
      await user.click(cell('posts.write', 'Editor'))
      await user.click(cell('users.read', 'Editor'))
      calls[0]?.reject(new Error('Forbidden'))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith('Forbidden'))
      expect(cell('posts.write', 'Editor')).not.toBeChecked()
      expect(cell('users.read', 'Editor')).not.toBeChecked()
      expect(calls).toHaveLength(1)
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations while a sync is pending', async () => {
      const { container } = setup()
      await userEvent.click(cell('posts.write', 'Editor'))
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
