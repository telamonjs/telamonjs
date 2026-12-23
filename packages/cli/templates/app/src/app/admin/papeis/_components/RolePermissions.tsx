'use client'

import { useQuery } from '@tanstack/react-query'
import { Badge, QueryErrorState } from '@telamonjs/ui'
import { Msg } from '@telamonjs/ui/i18n'
import { rolesApi } from '@/lib/api/roles-client'

/**
 * What a role grants, under its open row in the list (`list.expand`). Mounted
 * only while the row is open, so the request waits for the first one; it shares
 * the matrix tab's query key, so a change made there shows here.
 */
export function RolePermissions({ roleId }: { roleId: string }) {
  const { data, error, refetch } = useQuery({ queryKey: ['papeis-matrix'], queryFn: rolesApi.matrix })

  if (error) return <QueryErrorState error={error} onRetry={refetch} />
  if (!data) {
    return (
      <p className='text-sm text-muted-foreground'>
        <Msg k='telamonjs.common.loading' />
      </p>
    )
  }

  const granted = new Set(data.roles.find((role) => role.id === roleId)?.permissionIds)
  const groups = new Map<string, string[]>()
  for (const permission of data.permissions) {
    if (!granted.has(permission.id)) continue
    const group = permission.category ?? permission.module
    groups.set(group, [...(groups.get(group) ?? []), permission.code])
  }

  return (
    <dl className='space-y-2 text-sm'>
      {[...groups].map(([group, codes]) => (
        <div key={group} className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          <dt className='w-32 shrink-0 text-muted-foreground'>{group}</dt>
          <dd className='flex flex-wrap gap-1'>
            {codes.map((code) => (
              <Badge key={code} variant='outline' className='font-mono'>
                {code}
              </Badge>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  )
}
