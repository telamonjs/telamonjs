'use client'

import { msg, useText as useLabel } from '@telamonjs/ui/i18n'
import { Button } from '@telamonjs/ui'

export function Save() {
  const t = useLabel()
  return <Button>{t(msg('common.save'))}</Button>
}
