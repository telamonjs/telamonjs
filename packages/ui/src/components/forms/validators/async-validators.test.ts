import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { setupZodLocale } from '../../../i18n/zod-locale'
import { uniqueCNPJ, uniqueCPF } from './async-validators'

afterEach(() => setupZodLocale('pt-BR'))

describe.each([
  ['uniqueCPF', uniqueCPF, 'CPF already registered'],
  ['uniqueCNPJ', uniqueCNPJ, 'CNPJ already registered'],
])('%s', (_, unique, taken) => {
  const messages = async (schema: z.ZodTypeAny) => {
    const r = await z.object({ doc: schema }).safeParseAsync({ doc: '1.2-3' })
    return r.success ? [] : r.error.issues.map(issue => [issue.path.join('.'), issue.message])
  }

  it('asks with the digits only, and lets a new one pass', async () => {
    const check = vi.fn(async () => false)
    expect(await messages(unique(check))).toEqual([])
    expect(check).toHaveBeenCalledWith('123')
  })

  it('refuses a taken one, in the language of the app or with the given message', async () => {
    setupZodLocale('en')
    expect(await messages(unique(async () => true))).toEqual([['doc', taken]])
    expect(await messages(unique(async () => true, 'Taken'))).toEqual([['doc', 'Taken']])
  })
})
