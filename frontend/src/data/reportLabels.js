import { getDictionary, SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n'

export const REPORT_LANGUAGES = SUPPORTED_LANGUAGES

export const UI_LABELS = Object.fromEntries(
  Object.entries(TRANSLATIONS).map(([code, dict]) => [code, dict.results]),
)

export function getUiLabels(langCode) {
  return getDictionary(langCode).results
}
