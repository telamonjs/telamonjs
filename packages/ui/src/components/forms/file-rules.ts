import type { useTelamonjsT } from '../../i18n/use-t'

type Translate = ReturnType<typeof useTelamonjsT>

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}

/** A `maxSize` from here on (`Number.MAX_SAFE_INTEGER`, `Infinity`) is how apps say "no limit". */
export const NO_LIMIT = 1024 ** 4

/** MIME subtypes whose extension is not the subtype itself (`application/pdf` is PDF). */
const MIME_EXTENSION: Record<string, string> = {
  jpeg: 'JPG',
  plain: 'TXT',
  markdown: 'MD',
  mpeg: 'MP3',
  quicktime: 'MOV',
  msword: 'DOC',
  'vnd.ms-excel': 'XLS',
  'vnd.ms-powerpoint': 'PPT',
  'vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
  'vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
  'vnd.oasis.opendocument.text': 'ODT',
  'vnd.oasis.opendocument.spreadsheet': 'ODS',
  'x-zip-compressed': 'ZIP',
}

const isAnyType = (type: string) => type === '*/*' || type === '*'

/** `accept` as people read it (`PDF, JPG, images`); `undefined` when it accepts any type. */
export function readableAccept(accept: string | undefined, t: Translate): string | undefined {
  const types = (accept ?? '').split(',').map(a => a.trim()).filter(Boolean)
  if (types.length === 0 || types.some(isAnyType)) return undefined
  const names = types.map(type => {
    if (type.startsWith('.')) return type.slice(1).toUpperCase()
    if (type === 'image/*') return t('form.typeImages')
    if (type === 'video/*') return t('form.typeVideos')
    if (type === 'audio/*') return t('form.typeAudio')
    if (type === 'video/mpeg') return 'MPEG'
    const subtype = type.slice(type.indexOf('/') + 1).toLowerCase()
    return MIME_EXTENSION[subtype] ?? subtype.replace(/^x-|\+.*$/g, '').toUpperCase()
  })
  return [...new Set(names)].join(', ')
}

/** Why a file is refused by `maxSize` or `accept`; `undefined` when it is fine. */
export function fileProblem(
  file: File,
  { accept, maxSize }: { accept?: string; maxSize?: number },
  t: Translate
): string | undefined {
  if (maxSize && file.size > maxSize) return t('form.uploadMax', { size: formatFileSize(maxSize) })
  if (!accept) return undefined
  const extension = `.${file.name.split('.').pop()?.toLowerCase()}`
  const fine = accept.split(',').map(type => type.trim()).some(type => {
    if (isAnyType(type)) return true
    if (type.startsWith('.')) return extension === type.toLowerCase()
    if (type.endsWith('/*')) return file.type.startsWith(type.slice(0, -1))
    return file.type === type
  })
  return fine ? undefined : t('form.uploadInvalidType', { accept: readableAccept(accept, t) ?? accept })
}
