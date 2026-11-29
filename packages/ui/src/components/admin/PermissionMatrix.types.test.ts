/**
 * Type-level tests for `PermissionMatrixProps`: `onToggle` and `onRoleChange`
 * are exclusive write modes. Type-checked by `pnpm type-check`
 * (`tsconfig.typetest.json`); the runtime assertion only keeps vitest happy.
 */
import { describe, expect, it } from 'vitest'
import type { PermissionMatrixProps } from './PermissionMatrix'

const base = { roles: [], permissions: [], granted: () => false }

export const readOnlyMatrix: PermissionMatrixProps = base
export const perCell: PermissionMatrixProps = { ...base, onToggle: () => {} }
export const perRole: PermissionMatrixProps = { ...base, onRoleChange: async () => {} }
// @ts-expect-error -- pick one write mode
export const both: PermissionMatrixProps = { ...base, onToggle: () => {}, onRoleChange: async () => {} }

describe('PermissionMatrixProps', () => {
  it('compiles (see the type assertions above)', () => {
    expect([readOnlyMatrix, perCell, perRole, both]).toHaveLength(4)
  })
})
