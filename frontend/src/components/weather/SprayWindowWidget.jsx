import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'
import { getDictionary, getLocaleForLanguage } from '../../i18n'
import { fetchSprayWindow, searchWeatherCity } from '../../services/diseaseApi'
import {
  AlertTriangleIcon,
  CloudSunIcon,
  DropletIcon,
  MapPinIcon,
  ReplaceIcon,
  SearchIcon,
  ThermometerIcon,
  WindIcon,
} from '../Icons'
import './SprayWindowWidget.css'

const LOCATION_STORAGE_KEY = 'floricare_location'

function readSavedLocation() {
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed.latitude === 'number' &&
      typeof parsed.longitude === 'number'
    ) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

function saveLocation(loc) {
  try {
    if (!loc) {
      window.localStorage.removeItem(LOCATION_STORAGE_KEY)
    } else {
      window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc))
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function formatHourShort(isoString, locale) {
  if (!isoString) return ''
  try {
    const dt = new Date(isoString)
    if (Number.isNaN(dt.getTime())) {
      const m = String(isoString).match(/T(\d{2}:\d{2})/)
      return m ? m[1] : isoString
    }
    return dt.toLocaleTimeString(locale || undefined, {
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return isoString
  }
}

function formatDayHourLabel(isoString, locale) {
  if (!isoString) return ''
  try {
    const dt = new Date(isoString)
    if (Number.isNaN(dt.getTime())) return isoString
    return dt.toLocaleString(locale || undefined, {
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return isoString
  }
}

export default function SprayWindowWidget({
  language = null,
  compact = false,
  collapsible = false,
  defaultOpen = true,
}) {
  const { language: globalLanguage } = useLanguage()
  const activeLang = language || globalLanguage || 'en'
  const dict = getDictionary(activeLang)
  const w = dict.weather
  const locale = getLocaleForLanguage(activeLang)

  const [isOpen, setIsOpen] = useState(defaultOpen)
  const [savedLocation, setSavedLocation] = useState(() => readSavedLocation())
  const [cityQuery, setCityQuery] = useState('')
  const [cityResults, setCityResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [isLoadingForecast, setIsLoadingForecast] = useState(false)
  const [forecast, setForecast] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [searchAttemptedEmpty, setSearchAttemptedEmpty] = useState(false)

  const loadForecastFor = useCallback(
    async (loc) => {
      if (!loc) return
      setIsLoadingForecast(true)
      setErrorMessage('')
      try {
        const data = await fetchSprayWindow({
          lat: loc.latitude,
          lon: loc.longitude,
        })
        setForecast(data)
      } catch {
        setErrorMessage(w.offlineMessage)
        setForecast(null)
      } finally {
        setIsLoadingForecast(false)
      }
    },
    [w.offlineMessage],
  )

  useEffect(() => {
    if (!savedLocation || forecast || errorMessage) {
      return undefined
    }
    let active = true
    fetchSprayWindow({
      lat: savedLocation.latitude,
      lon: savedLocation.longitude,
    })
      .then((data) => {
        if (!active) return
        setForecast(data)
        setErrorMessage('')
      })
      .catch(() => {
        if (!active) return
        setErrorMessage(w.offlineMessage)
        setForecast(null)
      })
    return () => {
      active = false
    }
  }, [savedLocation, forecast, errorMessage, w.offlineMessage])

  const handleCitySearch = async (e) => {
    e.preventDefault()
    const trimmed = cityQuery.trim()
    if (trimmed.length < 2) return
    setIsSearching(true)
    setErrorMessage('')
    setSearchAttemptedEmpty(false)
    try {
      const data = await searchWeatherCity(trimmed)
      const list = data.results || []
      setCityResults(list)
      setSearchAttemptedEmpty(list.length === 0)
    } catch {
      setCityResults([])
      setErrorMessage(w.offlineMessage)
    } finally {
      setIsSearching(false)
    }
  }

  const handlePickCity = (place) => {
    const locObj = {
      name: place.name,
      admin1: place.admin1 || '',
      country: place.country || '',
      latitude: place.latitude,
      longitude: place.longitude,
    }
    setSavedLocation(locObj)
    saveLocation(locObj)
    setCityResults([])
    setSearchAttemptedEmpty(false)
    loadForecastFor(locObj)
  }

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMessage(w.geoUnsupported)
      return
    }
    setIsLocating(true)
    setErrorMessage('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const locObj = {
          name: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
          admin1: '',
          country: '',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        }
        setSavedLocation(locObj)
        saveLocation(locObj)
        setIsLocating(false)
        loadForecastFor(locObj)
      },
      () => {
        setIsLocating(false)
        setErrorMessage(w.geoDenied)
      },
      { timeout: 10000 },
    )
  }

  const showForecastLoading =
    isLoadingForecast ||
    (isOpen && Boolean(savedLocation) && !forecast && !errorMessage)

  const locationDisplay = savedLocation
    ? [savedLocation.name, savedLocation.admin1, savedLocation.country]
        .filter(Boolean)
        .join(', ')
    : ''

  return (
    <section
      className={`spray-weather screen-only ${compact ? 'spray-weather--compact' : ''} ${
        collapsible && !isOpen ? 'spray-weather--collapsed' : ''
      }`}
      aria-label={w.title}
    >
      <div className="spray-weather__head">
        <div className="spray-weather__title-group">
          <span className="spray-weather__icon" aria-hidden="true">
            <CloudSunIcon size={18} />
          </span>
          {!isOpen ? (
            <div className="spray-weather__summary-line">
              {savedLocation ? (
                <>
                  <span className="spray-summary-town">
                    <MapPinIcon size={12} />
                    <span>{savedLocation.name}</span>
                  </span>
                  {forecast?.current?.temperature_c != null && (
                    <span className="spray-summary-chip">
                      {w.nowLabel}: <strong>{forecast.current.temperature_c}°C</strong>
                    </span>
                  )}
                  {forecast ? (
                    <span className="spray-summary-window">
                      {w.bestWindowTitle}:{' '}
                      <strong>
                        {forecast.best_window
                          ? `${formatDayHourLabel(forecast.best_window.start_time, locale)}${
                              forecast.best_window.hours_count > 1
                                ? ` – ${formatHourShort(forecast.best_window.end_time, locale)}`
                                : ''
                            }`
                          : w.noGoodWindow}
                      </strong>
                    </span>
                  ) : errorMessage ? (
                    <span className="spray-summary-muted">{w.setTownPrompt}</span>
                  ) : (
                    <span className="spray-summary-muted">{w.loadingForecast}</span>
                  )}
                </>
              ) : (
                <span className="spray-summary-prompt">
                  <strong>{w.title}</strong>
                  <span aria-hidden="true"> · </span>
                  <span>{w.setTownPrompt}</span>
                </span>
              )}
            </div>
          ) : (
            <div>
              <h3>{w.title}</h3>
              {!compact && <p>{w.subtitle}</p>}
            </div>
          )}
        </div>

        <div className="spray-weather__head-actions">
          {savedLocation && isOpen && (
            <button
              type="button"
              className="spray-weather__icon-btn"
              onClick={() => loadForecastFor(savedLocation)}
              disabled={isLoadingForecast}
              title={w.refreshBtn}
              aria-label={w.refreshBtn}
            >
              <ReplaceIcon size={14} />
            </button>
          )}
          {collapsible && (
            <button
              type="button"
              className="spray-weather__toggle-btn"
              aria-expanded={isOpen}
              onClick={() => setIsOpen((prev) => !prev)}
            >
              {isOpen ? w.toggleHide : w.toggleShow}
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="spray-weather__body">
          <form className="spray-weather__controls" onSubmit={handleCitySearch}>
            <div className="spray-weather__search-wrap">
              <SearchIcon size={15} />
              <input
                type="text"
                className="spray-weather__input"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder={w.searchPlaceholder}
                aria-label={w.searchPlaceholder}
              />
            </div>
            <div className="spray-weather__control-btns">
              <button
                type="submit"
                className="spray-weather__btn spray-weather__btn--primary"
                disabled={isSearching || cityQuery.trim().length < 2}
              >
                {isSearching ? w.searchingBtn : w.searchBtn}
              </button>
              <button
                type="button"
                className="spray-weather__btn spray-weather__btn--outline"
                onClick={handleUseMyLocation}
                disabled={isLocating}
              >
                <MapPinIcon size={14} />
                <span>{isLocating ? w.locatingBtn : w.useLocationBtn}</span>
              </button>
            </div>
          </form>

          {cityResults.length > 0 && (
            <ul className="spray-weather__city-list" role="listbox">
              {cityResults.map((place) => (
                <li key={`${place.id || place.latitude}-${place.longitude}`}>
                  <button
                    type="button"
                    className="spray-weather__city-option"
                    onClick={() => handlePickCity(place)}
                  >
                    <strong>{place.name}</strong>
                    <span>
                      {[place.admin1, place.country].filter(Boolean).join(', ')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {searchAttemptedEmpty && cityResults.length === 0 && (
            <p className="spray-weather__muted">{w.noCityResults}</p>
          )}

          {errorMessage && (
            <div className="spray-weather__alert spray-weather__alert--warn" role="status">
              <AlertTriangleIcon size={16} />
              <span>{errorMessage}</span>
            </div>
          )}

          {!savedLocation && !showForecastLoading && !errorMessage && (
            <p className="spray-weather__muted">{w.emptyLocationPrompt}</p>
          )}

          {showForecastLoading && (
            <p className="spray-weather__muted">{w.loadingForecast}</p>
          )}

          {forecast && !showForecastLoading && (
            <>
              {locationDisplay && (
                <div className="spray-weather__loc-pill">
                  <MapPinIcon size={13} />
                  <span>{locationDisplay}</span>
                </div>
              )}

              <div className="spray-weather__metrics-row">
                <span className="spray-now-badge">{w.nowLabel}</span>
                <div className="spray-metric-chip">
                  <ThermometerIcon size={15} />
                  <span>{w.tempLabel}:</span>
                  <strong>
                    {forecast.current?.temperature_c != null
                      ? `${forecast.current.temperature_c}°C`
                      : '—'}
                  </strong>
                </div>
                <div className="spray-metric-chip">
                  <DropletIcon size={15} />
                  <span>{w.humidityLabel}:</span>
                  <strong>
                    {forecast.current?.humidity_pct != null
                      ? `${forecast.current.humidity_pct}%`
                      : '—'}
                  </strong>
                </div>
                <div className="spray-metric-chip">
                  <WindIcon size={15} />
                  <span>{w.windLabel}:</span>
                  <strong>
                    {forecast.current?.wind_kmh != null
                      ? `${forecast.current.wind_kmh} ${w.windUnit}`
                      : '—'}
                  </strong>
                </div>
              </div>

              {forecast.humidity_alert?.active && (
                <div className="spray-weather__alert spray-weather__alert--humidity" role="note">
                  <AlertTriangleIcon size={17} />
                  <div>
                    <strong>
                      {w.humidityAlertTitle}
                      {forecast.humidity_alert.peak_humidity_pct != null
                        ? ` · ${w.humidityAlertPeakLabel} ${forecast.humidity_alert.peak_humidity_pct}%`
                        : ''}
                    </strong>
                    <p>{w.humidityAlertAdvice}</p>
                  </div>
                </div>
              )}

              <div
                className={`spray-weather__best ${
                  forecast.best_window ? 'is-good' : 'is-none'
                }`}
              >
                <span className="spray-weather__best-label">{w.bestWindowTitle}</span>
                {forecast.best_window ? (
                  <p className="spray-weather__best-value">
                    <strong>
                      {formatDayHourLabel(forecast.best_window.start_time, locale)}
                      {forecast.best_window.hours_count > 1
                        ? ` – ${formatHourShort(forecast.best_window.end_time, locale)}`
                        : ''}
                    </strong>{' '}
                    <span>
                      ({w.hourBlockBadge(forecast.best_window.hours_count)})
                    </span>
                  </p>
                ) : (
                  <p className="spray-weather__best-value">{w.noGoodWindow}</p>
                )}
              </div>

              {forecast.slots?.length > 0 && (
                <div className="spray-weather__strip-wrap">
                  <span className="spray-weather__strip-title">
                    {w.hourlyStripHeading}
                  </span>
                  <div className="spray-weather__strip">
                    {forecast.slots.slice(0, 12).map((slot) => {
                      const primaryReason = slot.reasons?.[0] || 'calm_cool_dry'
                      const reasonLabel = w.reasons?.[primaryReason] || ''
                      const ratingLabel = w.ratings?.[slot.rating] || slot.rating
                      return (
                        <div
                          key={slot.time}
                          className={`spray-slot spray-slot--${slot.rating}`}
                        >
                          <span className="spray-slot__hour">
                            {formatHourShort(slot.time, locale)}
                          </span>
                          <span className={`spray-slot__badge spray-slot__badge--${slot.rating}`}>
                            {ratingLabel}
                          </span>
                          <span className="spray-slot__vals">
                            {slot.temperature_c != null ? `${slot.temperature_c}°C` : '—'}
                            {' · '}
                            {slot.humidity_pct != null ? `${slot.humidity_pct}%` : '—'}
                          </span>
                          <span className="spray-slot__wind">
                            <WindIcon size={11} />
                            <span>
                              {slot.wind_kmh != null
                                ? `${slot.wind_kmh} ${w.windUnit}`
                                : '—'}
                            </span>
                          </span>
                          {reasonLabel && (
                            <span className="spray-slot__reason">{reasonLabel}</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <p className="spray-weather__thresholds">{w.thresholdsNote}</p>
            </>
          )}

          <footer className="spray-weather__attribution">
            <span>
              {w.attributionWeatherPrefix}{' '}
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open-Meteo.com (CC BY 4.0)
              </a>
            </span>
            <span>
              {w.attributionSearchPrefix}{' '}
              <a
                href="https://www.geonames.org/"
                target="_blank"
                rel="noopener noreferrer"
              >
                GeoNames
              </a>
            </span>
          </footer>
        </div>
      )}
    </section>
  )
}
