/**
 * A field label placed mid-sentence ("Digite {label}", "Select {label}"): the
 * first character lowercased, unless the first word is an acronym (2+ letters,
 * all uppercase: "CEP", "UF", "CNPJ/CPF"), which stays as written. The rest of
 * the label is never touched ("Data de entrada no SUS" → "data de entrada no SUS").
 */
export function labelInSentence(label: string): string {
  // the first word's leading letters: "CNPJ/CPF" → "CNPJ", "E-mail" → "E"
  const letters = /^\p{L}*/u.exec(label)?.[0] ?? ''
  if (letters.length >= 2 && letters === letters.toUpperCase()) return label
  return label.charAt(0).toLowerCase() + label.slice(1)
}
