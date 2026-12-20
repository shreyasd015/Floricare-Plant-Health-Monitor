import { en } from './en'
import { hi } from './hi'
import { kn } from './kn'
import { mr } from './mr'

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeName: 'English', locale: 'en-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ', nativeName: 'ಕನ್ನಡ', locale: 'kn-IN' },
  { code: 'hi', label: 'हिन्दी', nativeName: 'हिन्दी', locale: 'hi-IN' },
  { code: 'mr', label: 'मराठी', nativeName: 'मराठी', locale: 'mr-IN' },
]

export const TRANSLATIONS = { en, kn, hi, mr }

export function normalizeLanguageCode(code) {
  const clean = String(code || '').trim().toLowerCase()
  return Object.hasOwn(TRANSLATIONS, clean) ? clean : 'en'
}

export function getDictionary(langCode) {
  return TRANSLATIONS[normalizeLanguageCode(langCode)]
}

export function getLocaleForLanguage(langCode) {
  const normalized = normalizeLanguageCode(langCode)
  const found = SUPPORTED_LANGUAGES.find((item) => item.code === normalized)
  return found ? found.locale : 'en-IN'
}

/**
 * Look up a dot-separated translation key strictly inside the active dictionary
 * (never silently falling back to English when a regional language is active).
 */
export function translateKey(langCode, keyPath, ...args) {
  const dict = getDictionary(langCode)
  const parts = String(keyPath || '').split('.')
  let current = dict
  for (const part of parts) {
    if (current == null || !Object.hasOwn(current, part)) {
      return ''
    }
    current = current[part]
  }
  if (typeof current === 'function') {
    return current(...args)
  }
  return current
}

export function resolveLocalizedError(langCode, err) {
  const normalized = normalizeLanguageCode(langCode)
  const dict = getDictionary(normalized)
  const apiErrors = dict.apiErrors || {}
  const code = err?.code || err?.payload?.error_code || err?.payload?.error_category

  if (code === 'FLOWER_MISMATCH') {
    const rawDetected = (err?.payload?.detected_flower || '').trim().toLowerCase()
    const rawSelected = (err?.payload?.selected_flower || '').trim().toLowerCase()
    const detectedName =
      (rawDetected && dict.flowers?.[rawDetected]?.name) ||
      err?.payload?.detected_flower ||
      ''
    const selectedName =
      (rawSelected && dict.flowers?.[rawSelected]?.name) ||
      err?.payload?.selected_flower ||
      ''
    if (typeof apiErrors.FLOWER_MISMATCH === 'function') {
      return apiErrors.FLOWER_MISMATCH(detectedName, selectedName)
    }
  }

  if (code && typeof apiErrors[code] === 'string') {
    return apiErrors[code]
  }

  if (normalized === 'en' && err?.message) {
    return err.message
  }

  return apiErrors.DEFAULT || err?.message || ''
}
