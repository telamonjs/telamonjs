/**
 * Whether a URL that came from data may be opened: http(s) and relative ones by default, so a
 * stored `javascript:` value never runs. Browser only (relative URLs resolve against the page).
 * @internal
 */
export function isOpenableUrl(url: string, protocols: readonly string[] = ['http:', 'https:']): boolean {
  try {
    return protocols.includes(new URL(url, window.location.href).protocol)
  } catch {
    return false
  }
}
