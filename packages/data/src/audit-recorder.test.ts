import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createAuditRecorder, type AuditRecord, type AuditRecorderOptions } from './audit.js'

/** Collects records in memory. */
function store<Subject extends string = string>(
  extra: Partial<AuditRecorderOptions<Subject>> = {}
): { rows: AuditRecord<Subject>[]; options: AuditRecorderOptions<Subject> } {
  const rows: AuditRecord<Subject>[] = []
  return { rows, options: { write: (record) => void rows.push(record), ...extra } }
}

const actor = { id: 'u-1' }
const read = { actor, action: 'READ', entityType: 'customers', entityId: 'c-1' }

afterEach(() => {
  vi.useRealTimers()
})

describe('createAuditRecorder', () => {
  describe('Rendering', () => {
    it('records the actor, action, entity and metadata, secrets redacted', async () => {
      const { rows, options } = store()
      const written = await createAuditRecorder(options).record({
        actor: { id: 'u-1', impersonatedBy: 'u-9' },
        action: 'REVEAL',
        entityType: 'customers',
        entityId: 'c-1',
        metadata: { field: 'taxId', token: 't' },
      })
      expect(written).toBe(true)
      expect(rows).toEqual([
        {
          userId: 'u-1',
          impersonatedBy: 'u-9',
          action: 'REVEAL',
          entityType: 'customers',
          entityId: 'c-1',
          metadata: { field: 'taxId', token: '[REDACTED]' },
        },
      ])
    })

    it('leaves out what was not given: no entityId, metadata, tenant or subjects keys', async () => {
      const { rows, options } = store()
      await createAuditRecorder(options).record({ actor, action: 'EXPORT', entityType: 'customers' })
      expect(rows).toEqual([{ userId: 'u-1', action: 'EXPORT', entityType: 'customers' }])
    })

    it('redact adds key fragments to the defaults', async () => {
      const { rows, options } = store({ redact: ['ssn'] })
      await createAuditRecorder(options).record({ ...read, metadata: { ssn: '1', password: 'p', ok: 1 } })
      expect(rows[0].metadata).toEqual({ ssn: '[REDACTED]', password: '[REDACTED]', ok: 1 })
    })
  })

  describe('Rendering — where from', () => {
    it('ipAddress and userAgent of the input are on the record', async () => {
      const { rows, options } = store()
      await createAuditRecorder(options).record({ ...read, ipAddress: '203.0.113.7', userAgent: 'curl/8' })
      expect(rows).toEqual([
        { userId: 'u-1', action: 'READ', entityType: 'customers', entityId: 'c-1', ipAddress: '203.0.113.7', userAgent: 'curl/8' },
      ])
    })

    it('a missing header (null) leaves the key out', async () => {
      const { rows, options } = store()
      await createAuditRecorder(options).record({ ...read, ipAddress: undefined, userAgent: null })
      expect(rows[0]).not.toHaveProperty('ipAddress')
      expect(rows[0]).not.toHaveProperty('userAgent')
    })
  })

  describe('State Management', () => {
    it('tenant fills tenantId from the resolver, sync or async', async () => {
      const sync = store({ tenant: () => 't-1' })
      await createAuditRecorder(sync.options).record(read)
      expect(sync.rows[0].tenantId).toBe('t-1')

      const async = store({ tenant: async () => 't-2' })
      await createAuditRecorder(async.options).record(read)
      expect(async.rows[0].tenantId).toBe('t-2')
    })

    it("an input tenantId wins over the resolver (a job with no request); a resolver's null leaves it out", async () => {
      const tenant = vi.fn(() => 't-1')
      const { rows, options } = store({ tenant })
      await createAuditRecorder(options).record({ ...read, tenantId: 't-job' })
      expect(rows[0].tenantId).toBe('t-job')
      expect(tenant).not.toHaveBeenCalled()

      const none = store({ tenant: () => null })
      await createAuditRecorder(none.options).record(read)
      expect(none.rows[0]).not.toHaveProperty('tenantId')
    })

    it('subjects are kept without their empty values; none left → no subjects key', async () => {
      const { rows, options } = store<'patientId' | 'accountId'>()
      const recorder = createAuditRecorder(options)
      await recorder.record({ ...read, subjects: { patientId: 'p-1', accountId: undefined } })
      await recorder.record({ ...read, action: 'UPDATE', subjects: { accountId: undefined } })
      expect(rows[0].subjects).toEqual({ patientId: 'p-1' })
      expect(rows[1]).not.toHaveProperty('subjects')
    })

    it('subjects are typed by the Subject parameter', () => {
      const recorder = createAuditRecorder<'patientId'>({ write: () => undefined })
      expectTypeOf(recorder.record).parameter(0).toHaveProperty('subjects').toEqualTypeOf<
        Partial<Record<'patientId', string | null | undefined>> | undefined
      >()
    })
  })

  describe('Interactions — system actors', () => {
    const job = { id: null, label: 'job:sync-prices' } as const

    it('system: true takes an actor without an id: userId null and its label on the record', async () => {
      const rows: AuditRecord<string, true>[] = []
      const recorder = createAuditRecorder({ system: true, write: (record) => void rows.push(record) })
      await recorder.record({ actor: job, action: 'SYNC', entityType: 'products' })
      await recorder.record({ actor, action: 'SYNC', entityType: 'products' })
      expect(rows).toEqual([
        { userId: null, actorLabel: 'job:sync-prices', action: 'SYNC', entityType: 'products' },
        { userId: 'u-1', action: 'SYNC', entityType: 'products' },
      ])
    })

    it('dedup uses the label: another job is another actor; recent gets it in the key', async () => {
      const rows: unknown[] = []
      const recorder = createAuditRecorder({ system: true, dedup: { minutes: 10 }, write: (record) => void rows.push(record) })
      expect(await recorder.record({ ...read, actor: job })).toBe(true)
      expect(await recorder.record({ ...read, actor: { id: null, label: 'webhook:payments' } })).toBe(true)
      expect(await recorder.record({ ...read, actor: job })).toBe(false)
      expect(rows).toHaveLength(2)

      const recent = vi.fn(() => false)
      await createAuditRecorder({ system: true, dedup: { minutes: 10, recent }, write: () => undefined }).record({ ...read, actor: job })
      expect(recent).toHaveBeenCalledWith(
        { tenantId: null, userId: null, actorLabel: 'job:sync-prices', action: 'READ', entityType: 'customers', entityId: 'c-1' },
        expect.any(Date)
      )
    })

    it('userId is nullable only with system: true, so typed writes keep compiling', () => {
      expectTypeOf<AuditRecord['userId']>().toEqualTypeOf<string>()
      expectTypeOf<AuditRecord<string, true>['userId']>().toEqualTypeOf<string | null>()
      const strict = (record: AuditRecord): string => record.userId
      const plain = createAuditRecorder({ write: strict })
      // @ts-expect-error a system actor needs system: true
      void plain.record({ actor: job, action: 'SYNC', entityType: 'products' })
      // @ts-expect-error a write that needs a userId cannot take system records
      createAuditRecorder({ system: true, write: strict })
    })
  })

  describe('Interactions — transaction', () => {
    interface Tx {
      insert: (row: AuditRecord) => void
    }

    it('record(input, { tx }) hands tx to write; without it write gets an empty context', async () => {
      const inserted: AuditRecord[] = []
      const tx: Tx = { insert: (row) => void inserted.push(row) }
      const contexts: unknown[] = []
      const recorder = createAuditRecorder<string, Tx>({
        write: (record, context) => {
          contexts.push(context)
          context.tx?.insert(record)
        },
      })
      await recorder.record(read, { tx })
      await recorder.record(read)
      expect(inserted).toHaveLength(1)
      expect(contexts).toEqual([{ tx }, {}])
    })

    it('the app types tx, by parameter or from write; a recorder that names none refuses it', () => {
      const tx: Tx = { insert: () => undefined }
      const inferred = createAuditRecorder({ write: (_record: AuditRecord, _context: { tx?: Tx }) => undefined })
      expectTypeOf(inferred.record).parameter(1).toEqualTypeOf<{ tx?: Tx } | undefined>()
      const plain = createAuditRecorder({ write: () => undefined })
      // @ts-expect-error write would ignore the transaction
      void plain.record(read, { tx })
    })
  })

  describe('Interactions — dedup', () => {
    it('the same actor reading the same record within the window is recorded once', async () => {
      vi.useFakeTimers()
      const { rows, options } = store({ dedup: { minutes: 10 } })
      const recorder = createAuditRecorder(options)
      expect(await recorder.record(read)).toBe(true)
      vi.advanceTimersByTime(9 * 60_000)
      expect(await recorder.record(read)).toBe(false)
      expect(rows).toHaveLength(1)
      vi.advanceTimersByTime(60_000)
      expect(await recorder.record(read)).toBe(true)
      expect(rows).toHaveLength(2)
    })

    it('another actor, record, action or tenant is another read', async () => {
      const { rows, options } = store({ dedup: { minutes: 10, actions: ['READ', 'REVEAL'] } })
      const recorder = createAuditRecorder(options)
      await recorder.record(read)
      await recorder.record({ ...read, actor: { id: 'u-2' } })
      await recorder.record({ ...read, entityId: 'c-2' })
      await recorder.record({ ...read, action: 'REVEAL' })
      await recorder.record({ ...read, tenantId: 't-2' })
      expect(rows).toHaveLength(5)
    })

    it('dedupKey tells apart two reads of the same record; it is not on the record', async () => {
      const { rows, options } = store({ dedup: { minutes: 10, actions: ['REVEAL'] } })
      const recorder = createAuditRecorder(options)
      const reveal = { ...read, action: 'REVEAL' }
      expect(await recorder.record({ ...reveal, dedupKey: 'taxId' })).toBe(true)
      expect(await recorder.record({ ...reveal, dedupKey: 'phone' })).toBe(true)
      expect(await recorder.record(reveal)).toBe(true)
      expect(await recorder.record({ ...reveal, dedupKey: 'taxId' })).toBe(false)
      expect(rows).toHaveLength(3)
      expect(rows[0]).not.toHaveProperty('dedupKey')
    })

    it('dedup.recent gets the dedupKey of the call, and no such key without one', async () => {
      const recent = vi.fn(async () => false)
      const recorder = createAuditRecorder(store({ dedup: { minutes: 5, recent } }).options)
      await recorder.record({ ...read, dedupKey: 'taxId' })
      await recorder.record(read)
      const key = { tenantId: null, userId: 'u-1', action: 'READ', entityType: 'customers', entityId: 'c-1' }
      expect(recent.mock.calls.map(([first]: unknown[]) => first)).toStrictEqual([{ ...key, dedupKey: 'taxId' }, key])
    })

    it('the window opens once write resolved: a read during a write that then fails is not swallowed', async () => {
      const rows: AuditRecord[] = []
      let fail!: (error: Error) => void
      const write = vi.fn(async (record: AuditRecord): Promise<void> => void rows.push(record))
      write.mockImplementationOnce(() => new Promise<void>((_, reject) => (fail = reject)))
      const recorder = createAuditRecorder({ write, dedup: { minutes: 10 } })
      const first = recorder.record(read)
      expect(await recorder.record(read)).toBe(true)
      fail(new Error('rolled back'))
      await expect(first).rejects.toThrow('rolled back')
      // The failure of the first does not close the window the second opened
      expect(await recorder.record(read)).toBe(false)
      expect(rows).toHaveLength(1)
    })

    it('only dedup.actions are deduplicated (default READ): domain actions are always recorded', async () => {
      const { rows, options } = store({ dedup: { minutes: 10 } })
      const recorder = createAuditRecorder(options)
      await recorder.record({ ...read, action: 'EXPORT' })
      await recorder.record({ ...read, action: 'EXPORT' })
      expect(rows).toHaveLength(2)
    })

    it('without dedup every read is recorded', async () => {
      const { rows, options } = store()
      const recorder = createAuditRecorder(options)
      await recorder.record(read)
      await recorder.record(read)
      expect(rows).toHaveLength(2)
    })

    it('dedup.recent replaces the in-memory window with a lookup in the store, keyed with nulls', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T12:00:00Z'))
      const recent = vi.fn(async () => false)
      const { rows, options } = store({ tenant: () => 't-1', dedup: { minutes: 5, recent } })
      const recorder = createAuditRecorder(options)
      expect(await recorder.record({ ...read, entityId: undefined })).toBe(true)
      expect(recent).toHaveBeenCalledWith(
        { tenantId: 't-1', userId: 'u-1', action: 'READ', entityType: 'customers', entityId: null },
        new Date('2026-01-01T11:55:00Z')
      )
      recent.mockResolvedValueOnce(true)
      expect(await recorder.record(read)).toBe(false)
      expect(rows).toHaveLength(1)
    })
  })

  describe('Edge Cases', () => {
    it('a failing write rejects record() and does not open a window: the retry is written', async () => {
      const failure = new Error('db down')
      const rows: AuditRecord[] = []
      const write = vi.fn(async (record: AuditRecord) => void rows.push(record))
      write.mockRejectedValueOnce(failure)
      const recorder = createAuditRecorder({ write, dedup: { minutes: 10 } })
      await expect(recorder.record(read)).rejects.toBe(failure)
      expect(await recorder.record(read)).toBe(true)
      expect(rows).toHaveLength(1)
    })

    it('a failing tenant resolver rejects record() too: nothing is written without its tenant', async () => {
      const { rows, options } = store({
        tenant: () => {
          throw new Error('no tenant')
        },
      })
      await expect(createAuditRecorder(options).record(read)).rejects.toThrow('no tenant')
      expect(rows).toEqual([])
    })

    it('record can be passed around unbound', async () => {
      const { rows, options } = store()
      const { record } = createAuditRecorder(options)
      await record(read)
      expect(rows).toHaveLength(1)
    })
  })
})
