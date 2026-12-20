import type { DropSchema } from '../types/drop'

export class DropValidationError extends Error {}

const KNOWN_TYPES = ['article', 'product', 'ad', 'index']
const VALID_LAYOUTS = ['lead', 'column', 'small']
const PAGE_KEY_RE = /^[1-9][0-9]*$/

/** ドロップIDは自由な slug。月次(YYYY-MM)前提にしない */
export const DROP_ID_RE = /^[a-z0-9][a-z0-9-]*$/

export function isValidDropId(id: string): boolean {
  return DROP_ID_RE.test(id)
}

export function validateDrop(raw: unknown, expectedId: string): DropSchema {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new DropValidationError('Drop must be an object')
  }
  const obj = raw as Record<string, unknown>

  if (typeof obj.id !== 'string' || obj.id.length === 0) {
    throw new DropValidationError('Drop.id must be a non-empty string')
  }
  if (!isValidDropId(obj.id)) {
    throw new DropValidationError(
      `Drop.id must match ${DROP_ID_RE}: got "${obj.id}"`
    )
  }
  if (obj.id !== expectedId) {
    throw new DropValidationError(
      `Drop ID mismatch: filename=${expectedId} id=${obj.id}`
    )
  }
  if (typeof obj.title !== 'string' || obj.title.length === 0) {
    throw new DropValidationError('Drop.title must be a non-empty string')
  }
  if (typeof obj.publishedAt !== 'string' || obj.publishedAt.length === 0) {
    throw new DropValidationError('Drop.publishedAt must be a non-empty string')
  }
  if (typeof obj.pages !== 'object' || obj.pages === null || Array.isArray(obj.pages)) {
    throw new DropValidationError('Drop.pages must be an object')
  }

  const pages = obj.pages as Record<string, unknown>
  for (const [pageNum, items] of Object.entries(pages)) {
    if (!PAGE_KEY_RE.test(pageNum)) {
      throw new DropValidationError(
        `Page key must be a 1-indexed, non-zero-padded string (e.g. "1", "10"): got "${pageNum}"`
      )
    }
    if (!Array.isArray(items)) {
      throw new DropValidationError(`Page "${pageNum}" must be an array`)
    }
    items.forEach((item, i) => validateDropItem(item, pageNum, i))
  }

  return obj as unknown as DropSchema
}

function validateDropItem(item: unknown, pageNum: string, index: number): void {
  const loc = `page ${pageNum}, item ${index}`
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    throw new DropValidationError(`${loc}: item must be an object`)
  }
  const obj = item as Record<string, unknown>

  if (typeof obj.type !== 'string' || obj.type.length === 0) {
    throw new DropValidationError(`${loc}: type must be a non-empty string`)
  }
  if (!KNOWN_TYPES.includes(obj.type)) {
    throw new DropValidationError(`${loc}: unknown type "${obj.type}"`)
  }

  if (obj.type === 'article' || obj.type === 'product') {
    const refKey = obj.type === 'article' ? 'article' : 'product'
    if (typeof obj[refKey] !== 'string' || (obj[refKey] as string).length === 0) {
      throw new DropValidationError(
        `${loc}: ${obj.type}-type item requires non-empty "${refKey}" ${obj.type === 'article' ? 'slug' : 'id'}`
      )
    }
    if (typeof obj.layout !== 'string') {
      throw new DropValidationError(`${loc}: ${obj.type}-type item requires "layout"`)
    }
    if (!VALID_LAYOUTS.includes(obj.layout)) {
      throw new DropValidationError(
        `${loc}: invalid layout "${obj.layout}" (must be one of ${VALID_LAYOUTS.join(', ')})`
      )
    }
    return
  }

  // ad / index: typeが既知であること以外は何も要求しない(構造未確定)
}
