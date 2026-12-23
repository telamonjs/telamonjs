/** One changed field: the value before and the value sent. */
export interface FieldChange {
  old: unknown
  new: unknown
}

export interface ComputeDiffOptions {
  /** Keys never reported. Replaces the default `['createdAt', 'updatedAt']`. */
  ignore?: string[]
  /**
   * A value of another type is a change: `'1'` vs `1`, or `1n` vs `1`. Default
   * `false` compares a numeric string as a number. A Decimal-like still
   * compares as a number and dates still compare by instant.
   */
  strict?: boolean
  /**
   * Nested plain objects are reported per changed key, by dotted path:
   * `{ 'address.city': { old, new } }`. A nested key left out of `after` counts
   * as `null`; arrays stay one value. Default `false`: a nested object is one value.
   */
  deep?: boolean
  /**
   * The keys `redactPayload` masks, matched the same way. The mask in one of
   * them is a form sent back as shown, not a change; in any other key it is a
   * value like another. Default `DEFAULT_REDACT_KEYS`; pass your own list when
   * you redact with one.
   */
  redactKeys?: readonly string[]
}

const DIFF_IGNORE = ['createdAt', 'updatedAt']
const REDACTED = '[REDACTED]'

const isDecimal = (value: unknown): value is { toNumber(): number } =>
  typeof value === 'object' && value !== null && typeof (value as { toNumber?: unknown }).toNumber === 'function'

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

const isNumeric = (value: unknown): boolean => typeof value === 'number' || typeof value === 'bigint'

function changed(before: unknown, after: unknown, strict: boolean, isSecret: (key: string) => boolean, secret: boolean): boolean {
  // The client sent back the mask it was shown: nobody typed a value
  if (secret && after === REDACTED) return false
  if (before == null || after == null) return (before == null) !== (after == null)
  if (before instanceof Date || after instanceof Date) {
    return new Date(before as Date | string).getTime() !== new Date(after as Date | string).getTime()
  }
  const a = isDecimal(before) ? before.toNumber() : before
  const b = isDecimal(after) ? after.toNumber() : after
  if (strict && (isNumeric(a) || isNumeric(b)) && typeof a !== typeof b) return true
  if (typeof a === 'number' || typeof b === 'number') return Number(a) !== Number(b)
  if (typeof a === 'bigint' || typeof b === 'bigint') return String(a) !== String(b)
  // Inside a nested value '1' is not 1, as in its JSON; key order does not count (jsonb reorders)
  if (Array.isArray(a) && Array.isArray(b)) return a.length !== b.length || a.some((item, i) => changed(item, b[i], true, isSecret, secret))
  if (isPlainObject(a) && isPlainObject(b)) return Object.keys({ ...a, ...b }).some((key) => changed(a[key], b[key], true, isSecret, secret || isSecret(key)))
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a) !== JSON.stringify(b)
  return a !== b
}

/**
 * The fields of `after` whose value differs from `before`, as `{ key: { old, new } }`
 * (`{}` when nothing changed). Reads only the keys of `after`, so a partial DTO
 * works, and skips its `undefined` values. Shallow: a nested object or array is
 * one value, compared by content (`deep` reports a nested object per key). A
 * secret key holding `redactPayload`'s own mask (`'[REDACTED]'`) is not a change: it
 * is a form sent back as shown (`redactKeys`). `null` equals `undefined`; dates compare by
 * instant (Date or ISO string); a Decimal-like (`toNumber()`) or numeric string
 * compares as a number (`strict` makes `'1'` vs `1` a change). `computeChanges`
 * returns the same result as `{ before, after }`.
 *
 * ```ts
 * const before = await prisma.order.findUniqueOrThrow({ where: { id } })
 * const diff = computeDiff(before, dto)   // { status: { old: 'OPEN', new: 'PAID' } }
 * ```
 */
export function computeDiff(before: object, after: object, options: ComputeDiffOptions = {}): Record<string, FieldChange> {
  const ignore = options.ignore ?? DIFF_IGNORE
  const fragments = (options.redactKeys ?? DEFAULT_REDACT_KEYS).map(normalize)
  const isSecret = (key: string): boolean => fragments.some((fragment) => normalize(key).includes(fragment))
  const diff: Record<string, FieldChange> = {}
  const walk = (old: Record<string, unknown>, next: object, path: string, within: boolean): void => {
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || ignore.includes(key)) continue
      const was = old[key]
      const secret = within || isSecret(key)
      if (options.deep && isPlainObject(was) && isPlainObject(value)) {
        // A nested object is sent whole: a key it lacks was removed
        walk(was, { ...Object.fromEntries(Object.keys(was).map((name) => [name, null])), ...value }, `${path}${key}.`, secret)
      } else if (changed(was, value, options.strict ?? false, isSecret, secret)) diff[path + key] = { old: was ?? null, new: value }
    }
  }
  walk(before as Record<string, unknown>, after, '', false)
  return diff
}

/**
 * `computeDiff` shaped as two records of the changed fields, for an audit row
 * with `before`/`after` columns: `{ before: { status: 'OPEN' }, after: { status: 'PAID' } }`
 * (both `{}` when nothing changed). Same options and comparison rules.
 */
export function computeChanges(
  before: object,
  after: object,
  options: ComputeDiffOptions = {}
): { before: Record<string, unknown>; after: Record<string, unknown> } {
  const changes = { before: {} as Record<string, unknown>, after: {} as Record<string, unknown> }
  for (const [key, change] of Object.entries(computeDiff(before, after, options))) {
    changes.before[key] = change.old
    changes.after[key] = change.new
  }
  return changes
}

/**
 * Key fragments `redactPayload` masks by default. Spread it to add your own:
 * `redactPayload(body, [...DEFAULT_REDACT_KEYS, 'ssn'])`.
 */
export const DEFAULT_REDACT_KEYS: readonly string[] = [
  'password',
  'passwd',
  // pt-BR schemas name it `senha`; same list as ui's AuditChangesViewer
  'senha',
  'secret',
  'token',
  'authorization',
  'cookie',
  'apikey',
  'accesskey',
  'privatekey',
  'credential',
]

// Array.isArray does not narrow a readonly array out of a union
const isReadonlyArray = (value: unknown): value is readonly string[] => Array.isArray(value)
const normalize = (key: string): string => key.toLowerCase().replace(/[-_]/g, '')

export interface RedactPayloadOptions {
  /** Key names or fragments to mask. Default: `DEFAULT_REDACT_KEYS`. */
  keys?: readonly string[]
  /**
   * `'contains'` (default): a key containing one of `keys` is secret.
   * `'exact'`: only a key equal to one of them, still case-insensitive and
   * ignoring `-`/`_` (`token` masks `Token`, not `accessToken`). A dotted path
   * (`computeDiff` with `deep`) is secret when one of its keys is.
   */
  match?: 'contains' | 'exact'
}

/**
 * A copy of `value` with the value of every secret key replaced by
 * `'[REDACTED]'`, through nested objects and arrays at any depth. A key is
 * secret when, lowercased and without `-`/`_`, it contains one of `keys` (so
 * `password` catches `newPassword`, `token` catches `REFRESH_TOKEN`, `apikey`
 * catches `api-key`). `keys` replaces the default list; pass
 * `{ keys, match: 'exact' }` to match whole key names only. Dates and class
 * instances (Decimal, Buffer) are returned as they are; the input is never
 * mutated.
 */
export function redactPayload(
  value: unknown,
  keysOrOptions: readonly string[] | RedactPayloadOptions = DEFAULT_REDACT_KEYS
): unknown {
  const { keys = DEFAULT_REDACT_KEYS, match = 'contains' }: RedactPayloadOptions = isReadonlyArray(keysOrOptions)
    ? { keys: keysOrOptions }
    : keysOrOptions
  const fragments = keys.map(normalize)
  const secret = (name: string): boolean =>
    match === 'exact'
      ? [name, ...name.split('.')].some((part) => fragments.includes(part))
      : fragments.some((fragment) => name.includes(fragment))
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk)
    if (!isPlainObject(node)) return node
    return Object.fromEntries(
      Object.entries(node).map(([key, child]) => {
        const name = normalize(key)
        return [key, secret(name) ? REDACTED : walk(child)]
      })
    )
  }
  return walk(value)
}

/**
 * One explicit audit row (a read of sensitive data, a domain action), ready
 * for the app to persist. Keys that were not given are absent.
 * `AuditRecord<Subject, true>` is what a recorder built with `system: true`
 * writes: `userId` may be null there. Plain `AuditRecord` keeps it a string.
 */
export interface AuditRecord<Subject extends string = string, System extends boolean = false> {
  /** From the `tenant` resolver, or the input's `tenantId`. */
  tenantId?: string
  /** `null` only with `system: true`, for an actor that is not a user. */
  userId: System extends true ? string | null : string
  /** The label of an actor that is not a user, e.g. `job:sync-prices`. */
  actorLabel?: string
  impersonatedBy?: string
  action: string
  entityType: string
  entityId?: string
  /** The input's metadata, redacted. */
  metadata?: unknown
  /** The input's, when given. */
  ipAddress?: string
  userAgent?: string
  /** The subjects the record concerns, without empty values; absent when none is left. */
  subjects?: Partial<Record<Subject, string>>
}

export interface AuditRecordInput<Subject extends string = string, System extends boolean = false> {
  /** Who acts. With `system: true` also a job or a webhook, named by its label: `{ id: null, label: 'job:sync-prices' }`. */
  actor: { id: string; impersonatedBy?: string } | (System extends true ? { id: null; label: string } : never)
  /** `READ`, `REVEAL`, `EXPORT`, or any domain action. */
  action: string
  entityType: string
  entityId?: string
  /** What else matters (the field revealed, the filters of an export); secrets are redacted. */
  metadata?: object
  /** Where the request came from. The recorder reads no request: pass both; an empty value is left out. */
  ipAddress?: string | null
  userAgent?: string | null
  /** Domain subjects the record concerns, e.g. `{ customerId }`: one indexed column each in the table. */
  subjects?: Partial<Record<Subject, string | null | undefined>>
  /** Wins over the `tenant` resolver: a job with no request context passes it. */
  tenantId?: string
  /**
   * One more part of the dedup key: calls that differ in it are written apart, e.g. the
   * field of a `REVEAL`. Not on the record; `dedup.recent` gets it in its key.
   */
  dedupKey?: string
}

export interface AuditRecorderOptions<Subject extends string = string, Tx = never, System extends boolean = false> {
  /**
   * Persists one record. A rejection rejects `record()`. `tx` is the transaction
   * the call passed (`record(input, { tx })`): write through it when it is there.
   */
  write: (record: AuditRecord<Subject, System>, context: { tx?: Tx }) => unknown
  /**
   * Also take actors that are not users (`{ id: null, label }`): their record
   * has `userId: null` and `actorLabel`, so `write` gets `AuditRecord<Subject, true>`
   * and the table needs a nullable `userId` and a column for the label.
   * Default `false`: the types refuse such an actor.
   */
  system?: System
  /** The app's tenant resolver; `null`/`undefined` leaves `tenantId` out. A throw rejects `record()`. */
  tenant?: () => string | null | undefined | Promise<string | null | undefined>
  /**
   * Reads recorded once per window: the same actor, action, entity type, id
   * and tenant (and `dedupKey`) within `minutes` is written once. Only `actions` are
   * deduplicated (default `['READ']`); every other action is always written.
   */
  dedup?: {
    minutes: number
    actions?: readonly string[]
    /**
     * Whether an equal record exists since `since`, looked up in the store, so
     * every instance shares the window. The key's missing values are `null`,
     * ready for a Prisma `where`; `dedupKey` is there only when the call gave one:
     * look it up where you store it. Default: an in-memory window per process.
     */
    recent?: (
      key: {
        tenantId: string | null
        userId: AuditRecord<Subject, System>['userId']
        /** Only for an actor that is not a user, whose `userId` is null. */
        actorLabel?: string
        action: string
        entityType: string
        entityId: string | null
        dedupKey?: string
      },
      since: Date
    ) => boolean | Promise<boolean>
  }
  /** Key fragments masked in `metadata`, on top of `DEFAULT_REDACT_KEYS`. */
  redact?: string[]
}

export interface AuditRecorder<Subject extends string = string, Tx = never, System extends boolean = false> {
  /**
   * Records one action; resolves `false` when the dedup window swallowed it.
   * Rejects when the tenant resolver or `write` fails: await it before
   * handing out what it audits.
   *
   * `tx` reaches `write`, so the record commits or rolls back with the work it
   * audits. The dedup window opens when `write` resolves; a rollback after that
   * is not seen from here, and an equal read within the window is then
   * swallowed. Audit last in the transaction, or look the window up in the
   * store (`dedup.recent`), where a rolled-back row does not exist.
   */
  record: (input: AuditRecordInput<Subject, System>, context?: { tx?: Tx }) => Promise<boolean>
}

/**
 * Explicit audit records, beside the HTTP mutations `createAuditInterceptor`
 * writes: reads of sensitive data and domain actions. ORM-agnostic: `write`
 * persists. `Subject` names the subject columns of the table; `Tx` is the app's
 * transaction client, for `record(input, { tx })`.
 *
 * ```ts
 * const audit = createAuditRecorder<'customerId'>({
 *   tenant: () => requireTenant(),
 *   dedup: { minutes: 10, actions: ['READ', 'REVEAL'] },
 *   write: ({ subjects, ...record }) => prisma.auditLog.create({ data: { ...record, ...subjects } }),
 * })
 * await audit.record({ actor: user, action: 'REVEAL', entityType: 'customers', entityId: id,
 *   metadata: { field: 'taxId' }, subjects: { customerId: id } })
 * ```
 */
export function createAuditRecorder<Subject extends string = string, Tx = never, System extends boolean = false>(
  options: AuditRecorderOptions<Subject, Tx, System>
): AuditRecorder<Subject, Tx, System> {
  const keys = [...DEFAULT_REDACT_KEYS, ...(options.redact ?? [])]
  const { dedup } = options
  const deduplicated = dedup?.actions ?? ['READ']
  // ponytail: per-process window, pruned past 10k keys; `dedup.recent` shares it across instances.
  const windows = new Map<string, number>()

  const record = async (input: AuditRecordInput<Subject, System>, context: { tx?: Tx } = {}): Promise<boolean> => {
    const tenantId = input.tenantId ?? (await options.tenant?.()) ?? undefined
    const { action, entityType, entityId } = input
    // The two shapes behind the conditional type, which does not narrow
    const actor: { id: string | null; label?: string; impersonatedBy?: string } = input.actor
    // userId is null only when `system` let the actor through
    const who = { userId: actor.id, ...(actor.id === null && { actorLabel: actor.label }) } as Pick<
      AuditRecord<Subject, System>,
      'userId' | 'actorLabel'
    >
    const subjects = Object.fromEntries(
      Object.entries(input.subjects ?? {}).filter(([, value]) => value != null)
    ) as Partial<Record<Subject, string>>
    const entry: AuditRecord<Subject, System> = {
      ...(tenantId != null && { tenantId }),
      ...who,
      ...(actor.impersonatedBy && { impersonatedBy: actor.impersonatedBy }),
      action,
      entityType,
      ...(entityId !== undefined && { entityId }),
      ...(input.metadata !== undefined && { metadata: redactPayload(input.metadata, keys) }),
      ...(input.ipAddress && { ipAddress: input.ipAddress }),
      ...(input.userAgent && { userAgent: input.userAgent }),
      ...(Object.keys(subjects).length > 0 && { subjects }),
    }
    if (!dedup || !deduplicated.includes(action)) {
      await options.write(entry, context)
      return true
    }

    const now = Date.now()
    const key = {
      tenantId: tenantId ?? null,
      ...who,
      action,
      entityType,
      entityId: entityId ?? null,
      ...(input.dedupKey !== undefined && { dedupKey: input.dedupKey }),
    }
    if (dedup.recent) {
      if (await dedup.recent(key, new Date(now - dedup.minutes * 60_000))) return false
      await options.write(entry, context)
      return true
    }
    const id = JSON.stringify(key)
    if ((windows.get(id) ?? 0) > now) return false
    await options.write(entry, context)
    // Opened after the write: two reads at once are both written, but none is lost to a write that fails.
    windows.set(id, now + dedup.minutes * 60_000)
    if (windows.size > 10_000) for (const [stale, until] of windows) if (until <= now) windows.delete(stale)
    return true
  }
  return { record }
}
