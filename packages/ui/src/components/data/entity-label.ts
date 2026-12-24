/**
 * Name of the row for accessible names: `rowLabelKey` when set and filled,
 * else the common label fields (name, title, label, description).
 */
export function getEntityLabel<TData>(row: TData, rowLabelKey?: string): string | undefined {
  const record = row as Record<string, unknown>
  const own = rowLabelKey ? record[rowLabelKey] : undefined
  if (own !== undefined && own !== null && own !== '') return String(own)
  // an object (a name per language) has no text to say
  const common = [record.name, record.title, record.label, record.description].find(
    value => value && typeof value !== 'object'
  )
  return common === undefined ? undefined : String(common)
}
