import type { PendingFile } from '../types'

const MAX_FILE_SIZE = 4 * 1024 * 1024 // keep in sync with the 4MB in core.ts

/* ======================

====================== */
///////////////////////////////////////////////////////////////////////////
//
// Comma as decimal separator (the one that can bite you). On devices with a European locale, inputMode: 'decimal' shows
// a comma key, not a dot. A user typing 12,50 gets 1250, a silent 100x price error.
// If you have users outside the US/UK, handle it. The catch is that a blanket , → .
// replacement breaks pasted values like 1,234.50.
// But then the gotcha is that if a user pastes 1,234 it would become 1.234 which is
// very unexpected. For this reason, I'm currently of the optinion that it's better to
// omit normalizeSeparators and omit inputMode: 'decimal' on the price input.
//
///////////////////////////////////////////////////////////////////////////

const _normalizeSeparators = (value: string) =>
  value.includes('.') ? value.replace(/,/g, '') : value.replace(',', '.')

/* ======================

====================== */

export const sanitizePrice = (value: string) =>
  value // ❌ normalizeSeparators(value)
    .replace(/[^\d.]/g, '') // digits and dots only
    .replace(/^(\d*\.)(.*)$/, (_, head, tail) => head + tail.replace(/\./g, '')) // first dot only
    .replace(/^(\d*\.\d{0,2}).*$/, '$1') // max 2 decimals

/* ======================

====================== */

export const sanitizeDigits = (value: string) => value.replace(/\D/g, '')

/* ======================

====================== */
// A file the user has chosen but that has NOT been uploaded yet.

export const createPendingFile = (file: File): PendingFile => ({
  id: crypto.randomUUID(),
  file,
  previewUrl: URL.createObjectURL(file)
})

/* ======================

====================== */
// Returns an error message, or null if the file is OK.

export const validateImageFile = (file: File): string | null => {
  if (!file.type.startsWith('image/')) return `"${file.name}" is not an image.`
  if (file.size > MAX_FILE_SIZE) return `"${file.name}" is larger than 4MB.`
  return null
}
