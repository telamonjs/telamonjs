import { afterEach, describe, expect, it, vi } from 'vitest'

const payload = '<svg></svg><img src=x onerror="alert(1)"><script>alert(1)</script>'

describe('sanitize-html', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('strips script vectors where a DOM exists', async () => {
    const { sanitizeSvg, sanitizeRichText } = await import('./sanitize-html')
    for (const out of [sanitizeSvg(payload), sanitizeRichText(payload)]) {
      expect(out).not.toContain('onerror')
      expect(out).not.toContain('<script')
    }
  })

  it('keeps the blob: address of an image, and of nothing else', async () => {
    const { sanitizeRichText, sanitizeSvg } = await import('./sanitize-html')
    const image = '<img src="blob:https://acme.com/1">'
    expect(sanitizeRichText(image)).toBe(image)
    expect(sanitizeRichText('<a href="blob:https://acme.com/1">x</a>')).toBe('<a>x</a>')
    expect(sanitizeRichText('<img src="javascript:alert(1)">')).toBe('<img>')
    expect(sanitizeSvg(image)).toBe('<img>')
  })

  it('fails closed without a DOM (SSR): returns an empty string, never the raw input', async () => {
    vi.stubGlobal('window', undefined)
    vi.resetModules()
    const { sanitizeSvg, sanitizeRichText } = await import('./sanitize-html')
    expect(sanitizeSvg(payload)).toBe('')
    expect(sanitizeRichText(payload)).toBe('')
  })
})
