'use client'

import { useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import { Badge } from '../../ui/badge'
import { Checkbox } from '../../ui/checkbox'
import { Input } from '../../ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select'
import { cn } from '../../utils'
import { getErrorMessage } from '../../utils/error-message'
import { wasToasted } from '../../utils/toasted-error'

export interface PermissionMatrixRole {
  id: string
  label: I18nText
  /** System roles are read-only unless `readOnly` is a function that says otherwise. */
  system?: boolean
}

export interface PermissionMatrixPermission {
  id: string
  /** Machine code (`posts.write`); shown in mono and searched. */
  code: string
  /** Human name; the code is used when absent. */
  label?: I18nText
  /** Rows are grouped by this value (category, module), in order of first appearance. */
  group: string
  description?: I18nText
  /** Short tag shown next to the name, e.g. the action (Read / Write / Execute). */
  badge?: I18nText
  /**
   * Level values (from the matrix `levels` catalog) this permission accepts once granted.
   * Absent or empty: the cell is a plain checkbox.
   */
  levels?: readonly string[]
}

export interface PermissionMatrixLevel {
  value: string
  label: I18nText
}

interface PermissionMatrixBaseProps {
  /** Columns. */
  roles: readonly PermissionMatrixRole[]
  /** Rows, grouped by `group`. */
  permissions: readonly PermissionMatrixPermission[]
  /**
   * Whether `roleId` holds `permissionId`. A function, so any storage shape
   * works (`role.permissionIds`, a Map of Sets, a bypass role that holds everything)
   * without encoding composite keys.
   */
  granted: (roleId: string, permissionId: string) => boolean
  /**
   * `true` locks every cell; a function decides per role and replaces the
   * default, which locks roles flagged `system` (return `false` to edit one).
   */
  readOnly?: boolean | ((roleId: string) => boolean)
  /** Display names for `group` values. Default: the raw group. */
  groupLabels?: Readonly<Record<string, I18nText>>
  /** Per-group, per-role "select all" checkbox. Default `true`. */
  selectAllInGroup?: boolean
  /** Search box filtering permissions by code, label, description and group. Default `true`. */
  searchable?: boolean
  /** Classes of the scroll container (default height `min(70vh, 720px)`). */
  className?: string
  /**
   * Level catalog, in display order. A granted cell of a permission with `levels`
   * gets a select of the levels it allows (plain text when read-only).
   */
  levels?: readonly PermissionMatrixLevel[]
  /** Current level of a granted cell. */
  level?: (roleId: string, permissionId: string) => string | undefined
  /**
   * Called when a level is picked. Same contract as `onToggle`: a returned promise shows
   * the level optimistically and busy until it settles; a rejection rolls it back and
   * toasts the error. Without it, levels are shown as text.
   */
  onLevelChange?: (roleId: string, permissionId: string, level: string) => void | Promise<unknown>
}

/**
 * Write mode: `onToggle` (per cell) or `onRoleChange` (a role's whole set), never
 * both. Without either the matrix is read-only.
 */
export type PermissionMatrixProps = PermissionMatrixBaseProps &
  (
    | {
        /**
         * Called per changed cell (a group "select all" calls it once per cell that differs).
         * Returning a promise shows the cell optimistically and busy until it settles;
         * a rejection rolls it back and toasts the error. Resolve after `granted`
         * reflects the change (await the refetch), or the cell flickers back.
         */
        onToggle?: (roleId: string, permissionId: string, next: boolean) => void | Promise<unknown>
        onRoleChange?: never
      }
    | {
        onToggle?: never
        /**
         * For an API that replaces a role's set (`sync(roleId, permissionIds)`): receives
         * every permission the role holds after the click, computed from `granted` over
         * `permissions` (so list them all). Calls are serialized per role: while one is
         * in flight, further clicks update the cells (marked busy, still clickable) and
         * the latest set is sent when it settles. A rejection rolls the role back to
         * `granted`, drops what was queued and toasts the error. Resolve after
         * `granted` reflects the change.
         */
        onRoleChange: (roleId: string, grantedPermissionIds: string[]) => Promise<unknown>
      }
  )

const cellKey = (roleId: string, permissionId: string) => `${roleId}\u0000${permissionId}`

/**
 * PermissionMatrix - roles × permissions grid of checkboxes, grouped by permission group.
 *
 * Pure UI: the app loads roles/permissions and persists toggles. Roles are columns,
 * permissions rows under their group; header row and first column stay sticky.
 *
 * @example
 * ```tsx
 * <PermissionMatrix
 *   roles={data.roles}
 *   permissions={data.permissions}
 *   granted={(roleId, permId) => byRole.get(roleId)?.has(permId) ?? false}
 *   onToggle={(roleId, permId, next) => toggle.mutateAsync({ roleId, permId, next })}
 * />
 * ```
 */
export function PermissionMatrix({
  roles,
  permissions,
  granted,
  onToggle,
  onRoleChange,
  readOnly,
  groupLabels,
  selectAllInGroup = true,
  searchable = true,
  className,
  levels,
  level,
  onLevelChange,
}: PermissionMatrixProps) {
  const t = useTelamonjsT()
  const text = useText()
  const [search, setSearch] = useState('')
  // Optimistic values of cells whose async onToggle is in flight.
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map())
  // Optimistic levels of cells whose async onLevelChange is in flight.
  const [pendingLevel, setPendingLevel] = useState<ReadonlyMap<string, string>>(new Map())
  // onRoleChange: optimistic set per role while a sync is in flight or queued (ref = latest, state = render).
  const desiredRef = useRef(new Map<string, ReadonlySet<string>>())
  const [desired, setDesired] = useState<ReadonlyMap<string, ReadonlySet<string>>>(new Map())
  const inFlight = useRef(new Set<string>())

  const groupName = (group: string) => text(groupLabels?.[group]) ?? group
  const permName = (p: PermissionMatrixPermission) => text(p.label) ?? p.code

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase()
    const byGroup = new Map<string, PermissionMatrixPermission[]>()
    for (const p of permissions) {
      const haystack = [p.code, text(p.label), text(p.description), p.group, text(groupLabels?.[p.group])]
      if (q && !haystack.some(s => s?.toLowerCase().includes(q))) continue
      byGroup.set(p.group, [...(byGroup.get(p.group) ?? []), p])
    }
    return [...byGroup]
  }, [permissions, search, text, groupLabels])

  const isLocked = (role: PermissionMatrixRole) =>
    (!onToggle && !onRoleChange) ||
    readOnly === true ||
    (typeof readOnly === 'function' ? readOnly(role.id) : role.system === true)
  const value = (roleId: string, permissionId: string) =>
    desired.get(roleId)?.has(permissionId) ??
    pending.get(cellKey(roleId, permissionId)) ??
    granted(roleId, permissionId)
  /** Cell waiting on its write: an onToggle in flight, or an onRoleChange set that differs from `granted`. */
  const isBusy = (roleId: string, permissionId: string) =>
    pending.has(cellKey(roleId, permissionId)) ||
    (desired.get(roleId)?.has(permissionId) ?? granted(roleId, permissionId)) !== granted(roleId, permissionId)

  const setRoleSet = (roleId: string, set: ReadonlySet<string> | undefined) => {
    if (set) desiredRef.current.set(roleId, set)
    else desiredRef.current.delete(roleId)
    setDesired(new Map(desiredRef.current))
  }

  const toastError = (err: unknown) => {
    if (!wasToasted(err)) toast.error(getErrorMessage(err) ?? t('admin.permissionMatrix.toggleError'))
  }

  // ponytail: one call in flight per role, the latest set coalesced behind it
  const flush = async (roleId: string) => {
    const sent = desiredRef.current.get(roleId)
    if (!onRoleChange || !sent || inFlight.current.has(roleId)) return
    inFlight.current.add(roleId)
    try {
      await onRoleChange(roleId, permissions.filter(p => sent.has(p.id)).map(p => p.id))
    } catch (err) {
      inFlight.current.delete(roleId)
      setRoleSet(roleId, undefined)
      toastError(err)
      return
    }
    inFlight.current.delete(roleId)
    if (desiredRef.current.get(roleId) === sent) setRoleSet(roleId, undefined)
    else void flush(roleId)
  }

  const changeRole = (roleId: string, ids: readonly string[], next: boolean) => {
    const set = new Set(
      desiredRef.current.get(roleId) ?? permissions.filter(p => granted(roleId, p.id)).map(p => p.id)
    )
    ids.forEach(id => (next ? set.add(id) : set.delete(id)))
    setRoleSet(roleId, set)
    void flush(roleId)
  }

  /** Shows `value` on `keys` while `write` is in flight; a rejection rolls back and toasts once. */
  const optimistic = async <V,>(
    setMap: Dispatch<SetStateAction<ReadonlyMap<string, V>>>,
    keys: readonly string[],
    value: V,
    write: () => unknown
  ) => {
    const update = (fn: (m: Map<string, V>, k: string) => void) =>
      setMap(prev => {
        const m = new Map(prev)
        keys.forEach(k => fn(m, k))
        return m
      })
    update((m, k) => m.set(k, value))
    try {
      await write()
    } catch (err) {
      toastError(err)
    } finally {
      update((m, k) => m.delete(k))
    }
  }

  const run = async (roleId: string, ids: readonly string[], next: boolean) => {
    if (ids.length === 0) return
    if (onRoleChange) return changeRole(roleId, ids, next)
    if (!onToggle) return
    await optimistic(setPending, ids.map(id => cellKey(roleId, id)), next, () =>
      Promise.all(ids.map(id => onToggle(roleId, id, next)))
    )
  }

  const levelLabel = (value: string) => text(levels?.find(l => l.value === value)?.label) ?? value

  const sticky = 'sticky left-0 bg-background'

  return (
    <div className='space-y-3'>
      {searchable && (
        <Input
          type='search'
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={t('admin.permissionMatrix.search')}
          aria-label={t('admin.permissionMatrix.searchLabel')}
          className='h-9 max-w-xs'
        />
      )}
      <div className={cn('max-h-[min(70vh,720px)] overflow-auto rounded-lg border', className)}>
        <table className='w-full border-separate border-spacing-0 text-sm'>
          <caption className='sr-only'>{t('admin.permissionMatrix.caption')}</caption>
          <thead>
            <tr>
              <th scope='col' className={cn(sticky, 'top-0 z-30 border-b px-3 py-2 text-left font-medium')}>
                {t('admin.permissionMatrix.permission')}
              </th>
              {roles.map(role => (
                <th
                  key={role.id}
                  scope='col'
                  className='sticky top-0 z-20 min-w-24 border-b bg-background px-3 py-2 text-center font-medium'
                >
                  <span className='flex flex-col items-center gap-1'>
                    {text(role.label)}
                    {role.system && <Badge variant='secondary'>{t('admin.permissionMatrix.system')}</Badge>}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          {groups.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={roles.length + 1} className='px-3 py-6 text-center text-muted-foreground'>
                  {t('admin.permissionMatrix.noResults')}
                </td>
              </tr>
            </tbody>
          )}
          {groups.map(([group, perms]) => (
            <tbody key={group}>
              <tr className='bg-muted'>
                <th
                  scope='rowgroup'
                  className='sticky left-0 z-10 border-b bg-muted px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground'
                >
                  {groupName(group)}
                </th>
                {roles.map(role => {
                  if (!selectAllInGroup) return <td key={role.id} className='border-b' />
                  const ids = perms.map(p => p.id)
                  const on = ids.filter(id => value(role.id, id)).length
                  return (
                    <td key={role.id} className='border-b px-3 py-1.5 text-center'>
                      <Checkbox
                        checked={on === ids.length ? true : on === 0 ? false : 'indeterminate'}
                        disabled={isLocked(role) || ids.some(id => pending.has(cellKey(role.id, id)))}
                        onCheckedChange={() => {
                          const next = on !== ids.length
                          void run(role.id, ids.filter(id => value(role.id, id) !== next), next)
                        }}
                        aria-label={t('admin.permissionMatrix.groupLabel', {
                          group: groupName(group),
                          role: text(role.label) ?? role.id,
                        })}
                      />
                    </td>
                  )
                })}
              </tr>
              {perms.map(p => (
                <tr key={p.id}>
                  <th scope='row' className={cn(sticky, 'z-10 border-b px-3 py-1.5 text-left font-normal')}>
                    {p.label !== undefined && <span className='block'>{text(p.label)}</span>}
                    <code className='text-xs text-muted-foreground'>{p.code}</code>
                    {p.badge !== undefined && (
                      <Badge variant='outline' className='ml-2 align-middle text-[10px]'>
                        {text(p.badge)}
                      </Badge>
                    )}
                    {p.description !== undefined && (
                      <span className='block text-xs text-muted-foreground'>{text(p.description)}</span>
                    )}
                  </th>
                  {roles.map(role => {
                    const key = cellKey(role.id, p.id)
                    const busy = isBusy(role.id, p.id) || pendingLevel.has(key)
                    const cellLabel = { permission: permName(p), role: text(role.label) ?? role.id }
                    const allowed = levels?.filter(l => p.levels?.includes(l.value)) ?? []
                    const current = pendingLevel.get(key) ?? level?.(role.id, p.id)
                    const showLevel = allowed.length > 0 && value(role.id, p.id)
                    return (
                      <td
                        key={role.id}
                        aria-busy={busy || undefined}
                        className={cn('border-b px-3 py-1.5 text-center', busy && 'opacity-60')}
                      >
                        <Checkbox
                          checked={value(role.id, p.id)}
                          // onRoleChange keeps cells clickable: the matrix queues the latest set
                          disabled={isLocked(role) || (busy && !onRoleChange)}
                          onCheckedChange={next => void run(role.id, [p.id], next === true)}
                          aria-label={t('admin.permissionMatrix.cellLabel', cellLabel)}
                        />
                        {showLevel &&
                          (isLocked(role) || !onLevelChange ? (
                            current !== undefined && (
                              <span className='block text-xs text-muted-foreground'>{levelLabel(current)}</span>
                            )
                          ) : (
                            <Select
                              value={current ?? ''}
                              disabled={busy}
                              onValueChange={next =>
                                void optimistic(setPendingLevel, [key], next, () =>
                                  onLevelChange(role.id, p.id, next)
                                )
                              }
                            >
                              <SelectTrigger
                                aria-label={t('admin.permissionMatrix.levelLabel', cellLabel)}
                                // a narrow column (many roles) would cut the label: the column grows, the title shows it whole
                                title={current !== undefined ? levelLabel(current) : undefined}
                                className='mx-auto mt-1 h-7 w-auto min-w-24 max-w-40 gap-1 px-2 py-0 text-xs'
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {allowed.map(l => (
                                  <SelectItem key={l.value} value={l.value} className='text-xs'>
                                    {text(l.label)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ))}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  )
}
