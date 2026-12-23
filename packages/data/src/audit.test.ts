import { describe, expect, it } from 'vitest'
import { DEFAULT_REDACT_KEYS, computeChanges, computeDiff, redactPayload } from './audit.js'

describe('computeDiff', () => {
  describe('Rendering', () => {
    it('returns only the changed keys as { old, new }', () => {
      expect(computeDiff({ name: 'Ann', age: 30 }, { name: 'Bea', age: 30 })).toEqual({
        name: { old: 'Ann', new: 'Bea' },
      })
    })

    it('reads the keys of after, so a partial DTO works', () => {
      expect(computeDiff({ name: 'Ann', email: 'a@x.io', age: 30 }, { age: 31 })).toEqual({
        age: { old: 30, new: 31 },
      })
    })

    it('nothing changed → {}', () => {
      expect(computeDiff({ name: 'Ann' }, { name: 'Ann' })).toEqual({})
    })
  })

  describe('Edge Cases', () => {
    it('a key missing from before is a change from null', () => {
      expect(computeDiff({}, { tag: 'x' })).toEqual({ tag: { old: null, new: 'x' } })
    })

    it('skips undefined values of after (a DTO field that was not sent)', () => {
      expect(computeDiff({ name: 'Ann' }, { name: undefined })).toEqual({})
    })

    it('null and undefined are the same; null to a value is a change', () => {
      expect(computeDiff({ note: undefined }, { note: null })).toEqual({})
      expect(computeDiff({ note: null }, { note: 'x' })).toEqual({ note: { old: null, new: 'x' } })
    })

    it('compares dates by instant, Date or ISO string on either side', () => {
      const at = new Date('2026-01-02T03:04:05.000Z')
      expect(computeDiff({ at }, { at: '2026-01-02T03:04:05.000Z' })).toEqual({})
      expect(computeDiff({ at }, { at: new Date(at.getTime()) })).toEqual({})
      expect(computeDiff({ at }, { at: '2026-01-03T00:00:00.000Z' })).toEqual({
        at: { old: at, new: '2026-01-03T00:00:00.000Z' },
      })
    })

    it('compares a Decimal-like (toNumber) and numeric strings as numbers', () => {
      const decimal = { toNumber: () => 12.5 }
      expect(computeDiff({ price: decimal }, { price: 12.5 })).toEqual({})
      expect(computeDiff({ price: decimal }, { price: '12.50' })).toEqual({})
      expect(computeDiff({ price: decimal }, { price: 13 })).toEqual({ price: { old: decimal, new: 13 } })
    })

    it('compares arrays and objects by value, shallow keys only', () => {
      expect(computeDiff({ tags: ['a', 'b'] }, { tags: ['a', 'b'] })).toEqual({})
      expect(computeDiff({ tags: ['a', 'b'] }, { tags: ['b', 'a'] })).toEqual({
        tags: { old: ['a', 'b'], new: ['b', 'a'] },
      })
      expect(computeDiff({ meta: { a: 1 } }, { meta: { a: 2 } })).toEqual({
        meta: { old: { a: 1 }, new: { a: 2 } },
      })
    })

    it('nested objects compare by value: key order (jsonb reorders), Decimal-like and dates do not count', () => {
      const at = new Date('2026-01-02T03:04:05.000Z')
      expect(
        computeDiff(
          { address: { city: 'X', zip: '1', at, price: { toNumber: () => 2 } } },
          { address: { zip: '1', at: at.toISOString(), price: 2, city: 'X' } }
        )
      ).toEqual({})
      // A nested key that was left out is a change: the object was sent without it
      expect(computeDiff({ address: { city: 'X', zip: '1' } }, { address: { city: 'X' } })).toHaveProperty('address')
    })

    it("a value that is redactPayload's own mask is not a change: the client sent back what it was shown", () => {
      expect(computeDiff({ apiToken: 't' }, { apiToken: '[REDACTED]' })).toEqual({})
      expect(computeDiff({ settings: { apiToken: 't', theme: 'a' } }, { settings: { apiToken: '[REDACTED]', theme: 'a' } })).toEqual({})
      expect(computeDiff({ credentials: { user: 'u' } }, { credentials: { user: '[REDACTED]' } }, { deep: true })).toEqual({})
      // Only a secret key is ever shown masked: on any other one the text is a value like another
      expect(computeDiff({ name: 'Ann' }, { name: '[REDACTED]' })).toEqual({ name: { old: 'Ann', new: '[REDACTED]' } })
      expect(computeDiff({ card: { ssn: '1' } }, { card: { ssn: '[REDACTED]' } })).toHaveProperty('card')
      expect(computeDiff({ card: { ssn: '1' } }, { card: { ssn: '[REDACTED]' } }, { redactKeys: ['ssn'] })).toEqual({})
      // A real value over a masked record was typed in: a change
      expect(computeDiff({ apiToken: '[REDACTED]' }, { apiToken: 'new' })).toHaveProperty('apiToken')
    })

    it('compares bigints', () => {
      expect(computeDiff({ n: 1n }, { n: 1n })).toEqual({})
      expect(computeDiff({ n: 1n }, { n: 2n })).toEqual({ n: { old: 1n, new: 2n } })
    })
  })

  describe('State Management', () => {
    it('ignores createdAt and updatedAt by default', () => {
      expect(computeDiff({ updatedAt: new Date(0), createdAt: 1 }, { updatedAt: new Date(), createdAt: 2 })).toEqual(
        {}
      )
    })

    it('ignore replaces the default list', () => {
      expect(computeDiff({ version: 1, updatedAt: 1 }, { version: 2, updatedAt: 2 }, { ignore: ['version'] })).toEqual(
        { updatedAt: { old: 1, new: 2 } }
      )
    })

    it('accepts class instances (a DTO) on either side', () => {
      class UpdateDto {
        constructor(public name: string) {}
      }
      expect(computeDiff(new UpdateDto('Ann'), new UpdateDto('Bea'))).toEqual({ name: { old: 'Ann', new: 'Bea' } })
    })

    it('deep: nested objects are reported per changed key, by dotted path', () => {
      expect(
        computeDiff(
          { name: 'Ann', address: { city: 'X', zip: '1', geo: { lat: 1 } }, tags: ['a'] },
          { name: 'Ann', address: { city: 'Y', zip: '1', geo: { lat: 2 } }, tags: ['b'] },
          { deep: true }
        )
      ).toEqual({
        'address.city': { old: 'X', new: 'Y' },
        'address.geo.lat': { old: 1, new: 2 },
        tags: { old: ['a'], new: ['b'] },
      })
    })

    it('deep: a nested key left out is reported as null; ignore works at every level; null to an object is one value', () => {
      expect(computeDiff({ settings: { a: 1, updatedAt: 1 } }, { settings: { updatedAt: 2 } }, { deep: true })).toEqual({
        'settings.a': { old: 1, new: null },
      })
      expect(computeDiff({ settings: null }, { settings: { a: 1 } }, { deep: true })).toEqual({
        settings: { old: null, new: { a: 1 } },
      })
    })

    it('deep: redactPayload masks the changed secret by its path, and an unchanged one is not reported', () => {
      const before = { settings: { apiToken: 't', theme: 'a' }, credentials: { user: 'u' } }
      const themed = { settings: { apiToken: 't', theme: 'b' }, credentials: { user: 'v' } }
      expect(redactPayload(computeDiff(before, themed, { deep: true }))).toEqual({
        'settings.theme': { old: 'a', new: 'b' },
        'credentials.user': '[REDACTED]',
      })
      const rotated = computeDiff(before, { settings: { apiToken: 't2', theme: 'a' } }, { deep: true })
      expect(redactPayload(rotated)).toEqual({ 'settings.apiToken': '[REDACTED]' })
      expect(redactPayload(rotated, { keys: ['apiToken'], match: 'exact' })).toEqual({ 'settings.apiToken': '[REDACTED]' })
      expect(redactPayload(rotated, { keys: ['settings'], match: 'exact' })).toEqual({ 'settings.apiToken': '[REDACTED]' })
    })

    it('does not mutate its inputs', () => {
      const before = { name: 'Ann' }
      const after = { name: 'Bea' }
      computeDiff(before, after)
      expect(before).toEqual({ name: 'Ann' })
      expect(after).toEqual({ name: 'Bea' })
    })

    it('strict: a value of another type is a change ("1" vs 1, 1n vs 1)', () => {
      expect(computeDiff({ code: 1 }, { code: '1' }, { strict: true })).toEqual({ code: { old: 1, new: '1' } })
      expect(computeDiff({ code: '1' }, { code: 1 }, { strict: true })).toEqual({ code: { old: '1', new: 1 } })
      expect(computeDiff({ n: 1n }, { n: 1 }, { strict: true })).toEqual({ n: { old: 1n, new: 1 } })
      // The default still compares them as numbers
      expect(computeDiff({ code: 1 }, { code: '1' })).toEqual({})
    })

    it('strict keeps the rest: same-type numbers, Decimal-like vs number, dates, null vs undefined', () => {
      const decimal = { toNumber: () => 12.5 }
      const at = new Date('2026-01-02T03:04:05.000Z')
      expect(
        computeDiff(
          { n: 2, price: decimal, at, note: undefined },
          { n: 2, price: 12.5, at: at.toISOString(), note: null },
          { strict: true }
        )
      ).toEqual({})
      expect(computeDiff({ n: 2 }, { n: 3 }, { strict: true })).toEqual({ n: { old: 2, new: 3 } })
    })
  })
})

describe('computeChanges', () => {
  it('returns the changed fields as { before, after }', () => {
    expect(computeChanges({ name: 'Ann', age: 30, city: 'X' }, { name: 'Bea', age: 31, city: 'X' })).toEqual({
      before: { name: 'Ann', age: 30 },
      after: { name: 'Bea', age: 31 },
    })
  })

  it('nothing changed → empty before and after; a missing old value is null', () => {
    expect(computeChanges({ name: 'Ann' }, { name: 'Ann' })).toEqual({ before: {}, after: {} })
    expect(computeChanges({}, { tag: 'x' })).toEqual({ before: { tag: null }, after: { tag: 'x' } })
  })

  it('takes the computeDiff options (ignore, strict)', () => {
    expect(computeChanges({ code: 1, version: 1 }, { code: '1', version: 2 }, { strict: true, ignore: ['version'] })).toEqual({
      before: { code: 1 },
      after: { code: '1' },
    })
  })
})

describe('redactPayload', () => {
  describe('Rendering', () => {
    it('masks secret keys and keeps the rest', () => {
      expect(redactPayload({ email: 'a@x.io', password: 'hunter2' })).toEqual({
        email: 'a@x.io',
        password: '[REDACTED]',
      })
    })

    // Consumer schemas are often pt-BR: a `senha` field must not reach the audit table
    it('masks pt-BR password fields too (senha, novaSenha)', () => {
      expect(redactPayload({ senha: 'x', novaSenha: 'y', nome: 'a' })).toEqual({
        senha: '[REDACTED]',
        novaSenha: '[REDACTED]',
        nome: 'a',
      })
    })

    it('matches keys case-insensitively, inside longer names and across _ and -', () => {
      expect(
        redactPayload({
          newPassword: 'a',
          REFRESH_TOKEN: 'b',
          clientSecret: 'c',
          Authorization: 'd',
          'api-key': 'e',
          api_key: 'f',
          privateKey: 'g',
          name: 'h',
        })
      ).toEqual({
        newPassword: '[REDACTED]',
        REFRESH_TOKEN: '[REDACTED]',
        clientSecret: '[REDACTED]',
        Authorization: '[REDACTED]',
        'api-key': '[REDACTED]',
        api_key: '[REDACTED]',
        privateKey: '[REDACTED]',
        name: 'h',
      })
    })

    it('goes deep through objects and arrays', () => {
      expect(redactPayload({ users: [{ name: 'a', password: 'x' }], auth: { token: 'y', scope: ['read'] } })).toEqual({
        users: [{ name: 'a', password: '[REDACTED]' }],
        auth: { token: '[REDACTED]', scope: ['read'] },
      })
      expect(redactPayload([{ secret: 1 }])).toEqual([{ secret: '[REDACTED]' }])
    })

    it('masks a whole object under a secret key', () => {
      expect(redactPayload({ credentials: { user: 'a', pass: 'b' } })).toEqual({ credentials: '[REDACTED]' })
    })
  })

  describe('State Management', () => {
    it('custom keys replace the default list', () => {
      expect(redactPayload({ ssn: '1', password: 'x' }, ['ssn'])).toEqual({ ssn: '[REDACTED]', password: 'x' })
      expect(redactPayload({ ssn: '1', password: 'x' }, [...DEFAULT_REDACT_KEYS, 'ssn'])).toEqual({
        ssn: '[REDACTED]',
        password: '[REDACTED]',
      })
    })

    it("match: 'exact' masks only whole key names (case, - and _ ignored), at any depth", () => {
      expect(
        redactPayload(
          { token: 'a', Token: 'b', accessToken: 'c', tokenizer: 'd', nested: [{ 'api-key': 'e', apiKeyId: 'f' }] },
          { keys: ['token', 'apikey'], match: 'exact' }
        )
      ).toEqual({
        token: '[REDACTED]',
        Token: '[REDACTED]',
        accessToken: 'c',
        tokenizer: 'd',
        nested: [{ 'api-key': '[REDACTED]', apiKeyId: 'f' }],
      })
    })

    it('the options form defaults to DEFAULT_REDACT_KEYS and contains', () => {
      expect(redactPayload({ newPassword: 'x', name: 'a' }, {})).toEqual({ newPassword: '[REDACTED]', name: 'a' })
      expect(redactPayload({ password: 'x', newPassword: 'y' }, { match: 'exact' })).toEqual({
        password: '[REDACTED]',
        newPassword: 'y',
      })
      expect(redactPayload({ ssn: '1', mySsn: '2' }, { keys: ['ssn'], match: 'contains' })).toEqual({
        ssn: '[REDACTED]',
        mySsn: '[REDACTED]',
      })
    })

    it('does not mutate its input', () => {
      const body = { password: 'x', nested: { token: 'y' } }
      redactPayload(body)
      expect(body).toEqual({ password: 'x', nested: { token: 'y' } })
    })
  })

  describe('Edge Cases', () => {
    it('returns primitives, null and undefined as they are', () => {
      expect(redactPayload('text')).toBe('text')
      expect(redactPayload(1)).toBe(1)
      expect(redactPayload(null)).toBeNull()
      expect(redactPayload(undefined)).toBeUndefined()
    })

    it('keeps Dates and class instances (Decimal, Buffer) intact instead of walking them', () => {
      const at = new Date(0)
      const decimal = new (class Decimal {
        token = 'internal'
      })()
      const out = redactPayload({ at, price: decimal }) as Record<string, unknown>
      expect(out.at).toBe(at)
      expect(out.price).toBe(decimal)
    })
  })
})
