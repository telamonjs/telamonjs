import { describe, it, expect } from 'vitest'
import {
  isAdminRole,
  isSuperAdminRole,
  hasGlobalDataVisibility,
  getPrimaryRole
} from './role-helpers'

const admin = { code: 'admin' }
const superadmin = { code: 'superadmin' }
const agente = { code: 'agente' }

describe('role-helpers', () => {
  it('isAdminRole: roles[] first, singular fallback', () => {
    expect(isAdminRole(null, [agente, admin])).toBe(true)
    expect(isAdminRole(null, [agente])).toBe(false)
    expect(isAdminRole(admin)).toBe(true)
    expect(isAdminRole(superadmin)).toBe(true)
    expect(isAdminRole(agente)).toBe(false)
    // roles[] present ignores the singular role
    expect(isAdminRole(admin, [agente])).toBe(false)
  })

  it('isSuperAdminRole: superadmin only', () => {
    expect(isSuperAdminRole(superadmin)).toBe(true)
    expect(isSuperAdminRole(admin)).toBe(false)
    expect(isSuperAdminRole(null, [superadmin])).toBe(true)
    expect(isSuperAdminRole(null, [admin])).toBe(false)
  })

  it('hasGlobalDataVisibility: admin and superadmin', () => {
    expect(hasGlobalDataVisibility(admin)).toBe(true)
    expect(hasGlobalDataVisibility(superadmin)).toBe(true)
    expect(hasGlobalDataVisibility(agente)).toBe(false)
  })

  it('getPrimaryRole: first of roles[], or singular, or null', () => {
    const a = { id: '1', code: 'admin' }
    const b = { id: '2', code: 'agente' }
    expect(getPrimaryRole(a, [b, a])).toEqual(b)
    expect(getPrimaryRole(a, [])).toEqual(a)
    expect(getPrimaryRole(a)).toEqual(a)
    expect(getPrimaryRole(null)).toBeNull()
    expect(getPrimaryRole()).toBeNull()
  })

  it('accepts roles as plain strings', () => {
    expect(isAdminRole('admin')).toBe(true)
    expect(isAdminRole(null, ['agente', 'superadmin'])).toBe(true)
    expect(isSuperAdminRole('superadmin')).toBe(true)
    expect(isSuperAdminRole(null, ['admin', { code: 'superadmin' }])).toBe(true)
    expect(hasGlobalDataVisibility('agente')).toBe(false)
  })

  it('reads a custom role shape through roleCode', () => {
    const roleCode = (role: unknown) => (role as { codigo: string }).codigo
    const admin = { id: '1', codigo: 'admin', nome: 'Admin' }
    const root = { id: '2', codigo: 'superadmin', nome: 'Root' }
    expect(isAdminRole(admin, undefined, roleCode)).toBe(true)
    expect(isAdminRole(admin)).toBe(false)
    expect(isSuperAdminRole(null, [admin, root], roleCode)).toBe(true)
    expect(hasGlobalDataVisibility(null, [root], roleCode)).toBe(true)
  })
})
