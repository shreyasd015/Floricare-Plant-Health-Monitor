import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getDictionary,
  getLocaleForLanguage,
  normalizeLanguageCode,
  resolveLocalizedError,
  SUPPORTED_LANGUAGES,
  translateKey,
} from '../i18n'
import { LanguageContext } from './useLanguage'

const STORAGE_KEY = 'floricare_lang'

function readInitialLanguage() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return normalizeLanguageCode(saved || 'en')
  } catch {
    return 'en'
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readInitialLanguage)

  const setLanguage = useCallback((nextCode) => {
    const normalized = normalizeLanguageCode(nextCode)
    setLanguageState(normalized)
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized)
    } catch {
      // Ignore storage quota/privacy restrictions cleanly
    }
  }, [])

  const dict = useMemo(() => getDictionary(language), [language])
  const locale = useMemo(() => getLocaleForLanguage(language), [language])

  useEffect(() => {
    document.documentElement.lang = language
    if (dict?.meta?.title) {
      document.title = dict.meta.title
    }
  }, [language, dict])

  const t = useCallback(
    (keyPath, ...args) => translateKey(language, keyPath, ...args),
    [language],
  )

  const translateError = useCallback(
    (err) => resolveLocalizedError(language, err),
    [language],
  )

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      locale,
      languages: SUPPORTED_LANGUAGES,
      dict,
      t,
      translateError,
    }),
    [language, setLanguage, locale, dict, t, translateError],
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}
