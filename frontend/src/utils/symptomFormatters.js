/**
 * Helpers for formatting AI-observed clues and Causes & Triggers metadata
 * cleanly across screen and print views without duplicating regex rules.
 */

const CAUSE_METRIC_TOKEN_RE =
  /((?:>=?|<=?|≥|≤)\s*\d+(?:\.\d+)?%?(?:\s*[–-]\s*\d+(?:\.\d+)?%)?|\d+(?:\.\d+)?\s*(?:°C)?\s*[–-]\s*\d+(?:\.\d+)?\s*°C|\d+(?:\.\d+)?\s*[–-]\s*\d+(?:\.\d+)?\s*(?:%|hours?|hrs?|days?)|\d+(?:\.\d+)?\+?\s*(?:%|hours?|hrs?|days?))/gi

export function formatObservedClue(clue) {
  const clean = String(clue || '')
    .trim()
    .replace(/\.+$/, '')
  if (!clean) return ''
  if (/^[a-z]/.test(clean)) {
    return `${clean.charAt(0).toUpperCase()}${clean.slice(1)}`
  }
  return clean
}

export function getCauseIconKind(causeText) {
  const raw = (causeText || '').toLowerCase()
  if (/pruning|cuts|bruising|wounds|कटाई|छंटाई|ಕತ್ತರಿ|छाटणी/.test(raw)) {
    return 'scissors'
  }
  if (
    /debris|spent|fallen|litter|old spotted|retention of older|अवशेष|गिरे|ಕೊಳೆತ|बಿದ್ದ/.test(
      raw,
    )
  ) {
    return 'debris'
  }
  if (
    /ventilation|airflow|stagnant air|dense|overcrowded|हवा|वायु|ಗಾಳಿ|वारा|दाट/.test(
      raw,
    )
  ) {
    return 'wind'
  }
  if (
    /humidity|moisture|water|rain|condensation|wetness|dew|overhead|misting|\bwet\b|नमी|पानी|बारिश|ओस|ತೇವಾಂಶ|ನೀರು|ಮಳೆ|ओलावा|पाणी|पाऊस/.test(
      raw,
    )
  ) {
    return 'droplet'
  }
  return 'dot'
}

export function splitCauseMetricTokens(text) {
  const raw = String(text || '')
  return raw.split(CAUSE_METRIC_TOKEN_RE).map((part, idx) => ({
    key: `${idx}-${part}`,
    text: part,
    isMetric: idx % 2 === 1 && part.length > 0,
  }))
}
