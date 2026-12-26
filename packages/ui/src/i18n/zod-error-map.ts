import { createTranslator, type AbstractIntlMessages } from 'next-intl'
import { z } from 'zod'
import type { TelamonjsLocale } from './locales'
import type { TelamonjsMessages } from './messages'

/** What the map reads of an issue, of zod 3 (`received`, `type`, `validation`) or of zod 4 (`input`, `origin`, `format`). */
interface AnyIssue {
  code?: string
  expected?: unknown
  received?: unknown
  input?: unknown
  type?: unknown
  origin?: unknown
  minimum?: unknown
  maximum?: unknown
  validation?: unknown
  format?: unknown
  params?: Record<string, unknown>
}

/**
 * Zod error map over `messages` that already hold the library's `telamonjs`
 * namespace (plus the app's own keys). No locale data is imported here, so
 * client code can install it from the provider's messages without bundling
 * every locale.
 */
export function installZodErrorMap(
  locale: TelamonjsLocale,
  messages: AbstractIntlMessages
): void {
  // Typed view for strict keys; the `telamonjs` namespace comes from the library.
  const t = createTranslator({
    locale,
    messages: messages as unknown as TelamonjsMessages,
    namespace: 'telamonjs.validation',
  })
  const tAbs = createTranslator({ locale, messages })
  const say = (issue: AnyIssue): string | undefined => {
    const missing = issue.received === 'undefined' || issue.received === 'null'
    switch (issue.code) {
      case 'invalid_type':
        if (issue.expected === 'date' && issue.input instanceof Date) return t('invalidDate')
        return missing || ('input' in issue && issue.input == null) ? t('required') : t('invalid')
      case 'too_small': {
        const min = Number(issue.minimum)
        switch (issue.type ?? issue.origin) {
          case 'string':
            return min === 1 ? t('required') : t('tooSmallString', { min })
          case 'number':
          case 'int':
            return t('tooSmallNumber', { min })
          case 'array':
            return t('tooSmallArray', { min })
          case 'date':
            return t('tooSmallDate', { min: new Date(min) })
        }
        return undefined
      }
      case 'too_big': {
        const max = Number(issue.maximum)
        switch (issue.type ?? issue.origin) {
          case 'string':
            return t('tooBigString', { max })
          case 'number':
          case 'int':
            return t('tooBigNumber', { max })
          case 'array':
            return t('tooBigArray', { max })
          case 'date':
            return t('tooBigDate', { max: new Date(max) })
        }
        return undefined
      }
      case 'invalid_string':
      case 'invalid_format': {
        const format = issue.validation ?? issue.format
        if (format === 'email') return t('invalidEmail')
        if (format === 'url') return t('invalidUrl')
        if (format === 'uuid' || format === 'guid') return t('invalidUuid')
        return t('invalid')
      }
      case 'invalid_enum_value':
        return t('invalidOption')
      case 'invalid_value':
        return issue.input == null ? t('required') : t('invalidOption')
      case 'invalid_date':
        return t('invalidDate')
      case 'custom': {
        // Library validators tag their issues with `params: { i18n: 'invalidCpf', values? }`
        // instead of a literal message, so refinements translate like built-in issues.
        const key = issue.params?.i18n
        if (typeof key !== 'string') return undefined
        const values = (issue.params?.values ?? {}) as never
        return key.includes('.') ? tAbs(key as never, values) : t(key as never, values)
      }
      default:
        return undefined
    }
  }
  // Zod 3 passes its own message along; zod 4 looks for it by itself when there is none here.
  const map = (issue: AnyIssue, ctx?: { defaultError: string }) => ({ message: say(issue) ?? ctx?.defaultError })
  z.setErrorMap(map as Parameters<typeof z.setErrorMap>[0])
}
