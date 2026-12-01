import { describe, it, expect } from 'vitest'
import { sessionState, stampSessionTimes } from './session'

describe('stampSessionTimes', () => {
  it('sets authTime and accessAt to the same instant, mutating the token', () => {
    const token: Record<string, unknown> = { id: 'u1' }
    const stamped = stampSessionTimes(token, 1000)
    expect(stamped).toBe(token)
    expect(stamped).toMatchObject({ id: 'u1', authTime: 1000, accessAt: 1000 })
  })

  it('defaults to Date.now()', () => {
    const before = Date.now()
    const { authTime, accessAt } = stampSessionTimes({})
    expect(authTime).toBeGreaterThanOrEqual(before)
    expect(accessAt).toBe(authTime)
  })
})

describe('sessionState', () => {
  const token = { authTime: 1000, accessAt: 2000 }

  it('fresh when nothing changed after the token was issued', () => {
    expect(sessionState(token, {})).toBe('fresh')
    expect(
      sessionState(token, { revokedAt: 1000, accessChangedAt: 2000 })
    ).toBe('fresh')
  })

  it('revoked when the revocation is newer than the login', () => {
    expect(sessionState(token, { revokedAt: 1001 })).toBe('revoked')
  })

  it('stale when access changed after the claims were computed', () => {
    expect(sessionState(token, { accessChangedAt: 2001 })).toBe('stale')
  })

  it('revoked wins over stale', () => {
    expect(
      sessionState(token, { revokedAt: 5000, accessChangedAt: 5000 })
    ).toBe('revoked')
  })

  it('null/undefined marks mean nothing changed', () => {
    expect(
      sessionState(token, { revokedAt: null, accessChangedAt: undefined })
    ).toBe('fresh')
    expect(sessionState({}, { revokedAt: null, accessChangedAt: null })).toBe(
      'fresh'
    )
  })

  it('missing claims count as 0: tokens issued before adoption are caught by any later mark', () => {
    expect(sessionState({}, {})).toBe('fresh')
    expect(sessionState({}, { revokedAt: 1 })).toBe('revoked')
    expect(sessionState({}, { accessChangedAt: 1 })).toBe('stale')
  })

  it('accepts Date and number marks alike', () => {
    expect(sessionState(token, { revokedAt: new Date(1001) })).toBe('revoked')
    expect(sessionState(token, { accessChangedAt: new Date(2001) })).toBe(
      'stale'
    )
    expect(
      sessionState(token, {
        revokedAt: new Date(999),
        accessChangedAt: new Date(1999),
      })
    ).toBe('fresh')
  })
})

describe('sessionState — idle', () => {
  const now = 1_000_000
  const idleMs = 30 * 60_000

  it('idle when more than idleMs passed since activeAt', () => {
    expect(sessionState({ activeAt: now - idleMs - 1 }, { idleMs }, now)).toBe('idle')
  })

  it('not idle at exactly idleMs (the boundary still counts as active)', () => {
    expect(sessionState({ activeAt: now - idleMs }, { idleMs }, now)).toBe('fresh')
  })

  it('a token without activeAt (issued before idle was enabled) is not idle', () => {
    expect(sessionState({ authTime: 1, accessAt: 1 }, { idleMs }, now)).toBe('fresh')
  })

  it('without idleMs there is no idle check', () => {
    expect(sessionState({ activeAt: 0 }, {}, now)).toBe('fresh')
    expect(sessionState({ activeAt: 0 }, { idleMs: null }, now)).toBe('fresh')
  })

  it('defaults now to Date.now()', () => {
    expect(sessionState({ activeAt: Date.now() - 2000 }, { idleMs: 1000 })).toBe('idle')
  })

  it('precedence: revoked > idle > stale', () => {
    const token = { authTime: 1000, accessAt: 1000, activeAt: 1000 }
    const late = 1000 + idleMs + 1
    expect(
      sessionState(token, { revokedAt: 2000, accessChangedAt: 2000, idleMs }, late)
    ).toBe('revoked')
    expect(sessionState(token, { accessChangedAt: 2000, idleMs }, late)).toBe('idle')
    expect(sessionState(token, { accessChangedAt: 2000, idleMs }, 2000)).toBe('stale')
  })
})

describe('sessionState — missingActiveAt', () => {
  const now = 1_000_000
  const idleMs = 30 * 60_000

  it("'active' (the default) never idles a token without activeAt", () => {
    const old = { authTime: now - idleMs - 1 }
    expect(sessionState(old, { idleMs }, now)).toBe('fresh')
    expect(sessionState(old, { idleMs, missingActiveAt: 'active' }, now)).toBe('fresh')
  })

  it("'authTime' measures a token without activeAt from its login time", () => {
    const marks = { idleMs, missingActiveAt: 'authTime' as const }
    expect(sessionState({ authTime: now - idleMs - 1 }, marks, now)).toBe('idle')
    expect(sessionState({ authTime: now - idleMs }, marks, now)).toBe('fresh')
  })

  it("'authTime' still prefers activeAt when the token has one", () => {
    const marks = { idleMs, missingActiveAt: 'authTime' as const }
    expect(sessionState({ authTime: 0, activeAt: now - 1000 }, marks, now)).toBe('fresh')
  })

  it("'authTime' on a token with neither time is not idle", () => {
    expect(sessionState({}, { idleMs, missingActiveAt: 'authTime' }, now)).toBe('fresh')
  })
})
