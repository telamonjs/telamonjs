import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * `@telamonjs/ui/i18n` is imported by Server Components (msg, fmtText, messages): a module of
 * the entry that uses React state/context or a next-intl hook must be a client module.
 */
const dir = __dirname
const CLIENT_ONLY =
  /\b(createContext|useContext|useState|useEffect|useMemo|useCallback|useRef|useTranslations|useFormatter|useNow|useLocale|useRouter)\b/

describe('@telamonjs/ui/i18n in Server Components', () => {
  const files = readdirSync(dir).filter(f => /\.tsx?$/.test(f) && !/\.(test|d)\.tsx?$/.test(f))

  it.each(files)('%s is a client module when it uses a client-only API', file => {
    const source = readFileSync(join(dir, file), 'utf8')
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    if (CLIENT_ONLY.test(code)) expect(source.trimStart().startsWith("'use client'")).toBe(true)
  })

  it('msg, fmtText and the messages are plain modules', () => {
    for (const file of ['msg.ts', 'fmt-text.ts', 'locales.ts', 'merge-messages.ts'])
      expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(/^'use client'/)
  })
})
