/** Error thrown by the queue adapters on a non-2xx response. */
export type QueueApiError = Error & { status: number }

function messageOf(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  // superjson middleware wraps every body (errors included) as `{ json: ... }`.
  const inner: unknown =
    'json' in body && body.json && typeof body.json === 'object' ? body.json : body
  const message = (inner as { message?: unknown }).message
  if (typeof message === 'string') return message || undefined
  if (Array.isArray(message)) {
    // class-validator reports one message per failed constraint.
    const parts = message.filter((m): m is string => typeof m === 'string' && m !== '')
    return parts.length ? parts.join('; ') : undefined
  }
  return undefined
}

/**
 * Builds the error for a failed request: the API's own `message` when the body
 * carries one (so toasts show it as-is), `fallback` otherwise. `status` keeps
 * the HTTP status for callers that branch on it.
 */
export function queueApiError(status: number, bodyText: string, fallback: string): QueueApiError {
  let body: unknown
  try {
    body = JSON.parse(bodyText)
  } catch {
    body = undefined
  }
  return Object.assign(new Error(messageOf(body) ?? fallback), { status })
}
