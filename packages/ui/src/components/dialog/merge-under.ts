/** `top` over `base`, skipping keys `top` leaves `undefined`. */
export function mergeUnder<T extends Record<string, unknown>>(
  base: T | undefined,
  top: T | undefined
): T | undefined {
  if (!base || !top) return top ?? base
  const merged: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(top)) {
    if (value !== undefined) merged[key] = value
  }
  return merged as T
}
