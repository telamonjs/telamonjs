'use client'

import { useTelamonjsT } from '../../i18n/use-t'

/**
 * Header of the actions column the library adds: for screen readers only, as an
 * empty `<th>` fails axe's empty-table-header. Also what tells that column from
 * an app's own `actions` column (see `isPinnedActions`).
 * @internal
 */
export function ActionsHeader() {
  const t = useTelamonjsT()
  return <span className='sr-only'>{t('list.actionsColumn')}</span>
}
