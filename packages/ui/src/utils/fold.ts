/** Lowercase + strip diacritics, for accent-insensitive search: "manutencao" matches "Manutenção". */
export const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
