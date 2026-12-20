import { describe, expect, it } from 'vitest'
import he from './locales/he.json'
import en from './locales/en.json'

function keys(obj: unknown, prefix = ''): string[] {
  if (Array.isArray(obj)) return [`${prefix}[${obj.length}]`]
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k))
  }
  return [prefix]
}

describe('translations', () => {
  it('Hebrew and English have exactly the same keys', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort())
  })
})
