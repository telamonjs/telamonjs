'use client'

import { useFormat } from '../../i18n/use-format'
import { useTelamonjsT } from '../../i18n/use-t'

/** "Last try at 14:32:05", under an error: the seconds tell that "Try again" did try. @internal */
export function LastTry({ at, className }: { at?: number | Date; className?: string }) {
  const t = useTelamonjsT()
  const format = useFormat()
  // React Query's `errorUpdatedAt` is 0 before the first error
  if (!at) return null
  return <p className={className}>{t('list.lastTry', { time: format.time(at, { seconds: true }) })}</p>
}
