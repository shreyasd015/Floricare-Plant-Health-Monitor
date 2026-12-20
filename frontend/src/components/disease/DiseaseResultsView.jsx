import { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'
import {
  buildCareChecklist,
  flattenCareChecklistKeys,
  getHealthyRoutineBullets,
  isHealthyReport,
  isPlaceholderScientificName,
} from '../../data/careChecklist'
import {
  fetchChecklistProgress,
  saveChecklistItem,
  translateDiseaseReport,
} from '../../services/diseaseApi'
import {
  AlertTriangleIcon,
  CheckDotIcon,
  ExternalLinkIcon,
  GlobeIcon,
  PhoneIcon,
  PrinterIcon,
  ReplaceIcon,
  ShieldAlertIcon,
} from '../Icons'
import CareChecklist from './CareChecklist'
import './DiseaseResultsView.css'
import PrintableReport from './PrintableReport'

function getSeverityTone(severity) {
  const val = (severity || '').toLowerCase()
  if (val.includes('low') || val.includes('healthy')) return 'low'
  if (val.includes('moderate') || val.includes('medium')) return 'moderate'
  if (
    val.includes('high') ||
    val.includes('severe') ||
    val.includes('critical')
  ) {
    return 'high'
  }
  return 'moderate'
}

function shortenBullet(text, maxLen = 92) {
  const clean = (text || '').trim()
  if (clean.length <= maxLen) return clean
  const sliced = clean.slice(0, maxLen)
  const lastSpace = sliced.lastIndexOf(' ')
  return `${(lastSpace > 48 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`
}

function getDemoChecklistStorageKey(result) {
  const f = (result.flower || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const d = (result.disease || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `floricare_demo_checklist_${f}_${d}`
}

export default function DiseaseResultsView({
  result,
  previewUrl,
  modelFramework = null,
  onTranslatedResult,
  onAnalyzeAnother,
}) {
  const { language, setLanguage, languages, dict, t, translateError } =
    useLanguage()
  const [activeTab, setActiveTab] = useState('overview')
  const [translations, setTranslations] = useState({})
  const [translationErrorInfo, setTranslationErrorInfo] = useState(null)
  const [failedLang, setFailedLang] = useState(null)
  const escalationRef = useRef(null)
  const pendingScrollRef = useRef(false)

  const [checkedMap, setCheckedMap] = useState(() => {
    if (result.is_demo_preview) {
      try {
        const raw = window.localStorage.getItem(getDemoChecklistStorageKey(result))
        return raw ? JSON.parse(raw) : {}
      } catch {
        return {}
      }
    }
    return {}
  })
  const [checklistErrorInfo, setChecklistErrorInfo] = useState(null)

  useEffect(() => {
    if (result.is_demo_preview || !result.report_id) return
    let active = true
    fetchChecklistProgress(result.report_id)
      .then((data) => {
        if (!active) return
        setCheckedMap(data.items || {})
      })
      .catch(() => {
        // Non-blocking: start empty if offline
      })
    return () => {
      active = false
    }
  }, [result.is_demo_preview, result.report_id])

  const isTranslatedView =
    language !== 'en' && Boolean(translations[language])
  const isTranslating =
    language !== 'en' && !translations[language] && failedLang !== language
  const activeResult = isTranslatedView ? translations[language] : result
  const labels = dict.results
  const flowerKey = (result.flower || '').trim().toLowerCase()
  const flowerDisplay =
    activeResult.flower_label ||
    (flowerKey ? t(`flowers.${flowerKey}.name`) : '') ||
    result.flower
  const isHealthy = isHealthyReport(activeResult, result)
  const resolvedTab =
    isHealthy && (activeTab === 'symptoms' || activeTab === 'treatment')
      ? 'overview'
      : activeTab

  useEffect(() => {
    if (resolvedTab === 'overview' && pendingScrollRef.current) {
      pendingScrollRef.current = false
      requestAnimationFrame(() => {
        escalationRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    }
  }, [resolvedTab])

  const handleJumpToEscalation = () => {
    pendingScrollRef.current = true
    setActiveTab('overview')
  }

  const checklistBuckets = useMemo(
    () =>
      buildCareChecklist(activeResult, {
        isHealthy,
        englishResult: result,
      }),
    [activeResult, isHealthy, result],
  )

  useEffect(() => {
    if (language === 'en' || translations[language] || failedLang === language) {
      return
    }

    let active = true
    const targetCode = language
    const reportId =
      result.report_id ||
      `demo-${(result.flower || '').toLowerCase()}-${(result.disease || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

    translateDiseaseReport({
      reportId,
      language: targetCode,
      report: result,
    })
      .then((response) => {
        if (!active) return
        const translated = response.translated_report
        setTranslations((prev) => ({
          ...prev,
          [targetCode]: translated,
        }))
        setFailedLang(null)
        setTranslationErrorInfo(null)
        onTranslatedResult?.(targetCode, translated)
      })
      .catch((err) => {
        if (!active) return
        setFailedLang(targetCode)
        setTranslationErrorInfo({
          code: err.code || 'TRANSLATE_ERROR',
          payload: err.payload || null,
          message: err.message,
        })
      })

    return () => {
      active = false
    }
  }, [language, translations, failedLang, result, onTranslatedResult])

  const handleSelectLanguage = (targetCode) => {
    setTranslationErrorInfo(null)
    setFailedLang(null)
    if (targetCode !== language) {
      setLanguage(targetCode)
    }
  }

  const handleToggleChecklistItem = async (itemKey, nextChecked) => {
    setChecklistErrorInfo(null)
    const prevChecked = Boolean(checkedMap[itemKey])
    const updatedMap = { ...checkedMap, [itemKey]: nextChecked }
    setCheckedMap(updatedMap)

    if (result.is_demo_preview || !result.report_id) {
      try {
        window.localStorage.setItem(
          getDemoChecklistStorageKey(result),
          JSON.stringify(updatedMap),
        )
      } catch {
        // Ignore storage quota issues cleanly
      }
      return
    }

    try {
      await saveChecklistItem(result.report_id, itemKey, nextChecked)
    } catch (err) {
      setCheckedMap((curr) => ({ ...curr, [itemKey]: prevChecked }))
      setChecklistErrorInfo({
        code: err.code || 'CHECKLIST_SAVE_ERROR',
        payload: err.payload || null,
        message: err.message,
      })
    }
  }

  const handlePrintReport = () => {
    window.print()
  }

  const confidencePercent =
    !result.is_demo_preview && typeof result.confidence === 'number'
      ? Math.round(result.confidence * 1000) / 10
      : null

  const severityTone = isHealthy
    ? 'low'
    : getSeverityTone(result.severity_label || result.severity)
  const overview = activeResult.overview_details || {}
  const treatment = activeResult.treatment_details || {}
  const prevention = activeResult.prevention_details || {}
  const additional = activeResult.additional_info || {}
  const aiObs = activeResult.ai_observations || null
  const references =
    activeResult.references?.length > 0
      ? activeResult.references
      : result.references || []
  const showScientificSubtitle =
    !isHealthy &&
    !isPlaceholderScientificName(result.scientific_name) &&
    (language === 'en' || isTranslatedView)

  const translationError =
    language !== 'en' && !isTranslatedView && failedLang === language && translationErrorInfo
      ? translateError(translationErrorInfo)
      : null
  const checklistError = checklistErrorInfo
    ? translateError(checklistErrorInfo)
    : null

  const obsCombined = [
    result.ai_observations?.visual_reasoning || '',
    ...(result.ai_observations?.observed_symptoms || []),
  ].join(' ')
  const rawSeverityText = (result.severity || '').toLowerCase()
  const showSeverityClarifyNote =
    !isHealthy &&
    rawSeverityText.includes('moderate') &&
    !rawSeverityText.includes('high') &&
    /\b(advanced|severe)\b/i.test(obsCombined)

  const summaryActionBullets = useMemo(() => {
    if (isHealthy) {
      return getHealthyRoutineBullets(activeResult, result, 3)
    }
    return (treatment.immediate_actions || []).slice(0, 3)
  }, [isHealthy, activeResult, result, treatment.immediate_actions])

  const checklistKeys = useMemo(
    () => flattenCareChecklistKeys(checklistBuckets),
    [checklistBuckets],
  )
  const checklistTotal = checklistKeys.length
  const checklistDone = checklistKeys.filter((k) => Boolean(checkedMap[k])).length

  const tabs = isHealthy
    ? [
      { id: 'overview', label: labels.tabs.overview },
      { id: 'prevention', label: labels.tabs.carePrevention },
      {
        id: 'checklist',
        label: labels.tabs.routineChecklist,
        badge: checklistTotal > 0 ? `${checklistDone}/${checklistTotal}` : null,
      },
    ]
    : [
      { id: 'overview', label: labels.tabs.overview },
      { id: 'symptoms', label: labels.tabs.symptoms },
      { id: 'treatment', label: labels.tabs.treatment },
      { id: 'prevention', label: labels.tabs.prevention },
      {
        id: 'checklist',
        label: labels.tabs.checklist,
        badge: checklistTotal > 0 ? `${checklistDone}/${checklistTotal}` : null,
      },
    ]

  return (
    <section className="results-view" aria-label={labels.sectionAria}>
      <div className="screen-only results-view__screen">
        {/* Language & PDF Report Toolbar */}
        <div className="results-toolbar">
          <div className="lang-switcher" role="group" aria-label={labels.languageLabel}>
            <span className="lang-switcher__label">
              <GlobeIcon size={15} />
              <span>{labels.languageLabel}:</span>
            </span>
            <div className="lang-switcher__pills">
              {languages.map((lang) => {
                const isActive = language === lang.code
                return (
                  <button
                    key={lang.code}
                    type="button"
                    className={`lang-pill ${isActive ? 'lang-pill--active' : ''}`}
                    onClick={() => handleSelectLanguage(lang.code)}
                    disabled={isTranslating}
                  >
                    {lang.label}
                  </button>
                )
              })}
            </div>
          </div>

          {!result.is_demo_preview && (
            <button
              type="button"
              className="btn btn-secondary results-toolbar__pdf"
              onClick={handlePrintReport}
              disabled={isTranslating}
            >
              <PrinterIcon size={16} />
              <span>{labels.downloadPdf}</span>
            </button>
          )}
        </div>

        {isTranslating && (
          <div className="translation-banner translation-banner--loading" role="status">
            <span className="translation-spinner" aria-hidden="true" />
            <span>{labels.translating}</span>
          </div>
        )}

        {translationError && (
          <div className="translation-banner translation-banner--error" role="alert">
            <AlertTriangleIcon size={18} />
            <span>{translationError}</span>
          </div>
        )}

        {isTranslatedView && !isTranslating && (
          <div className="translation-banner translation-banner--info" role="note">
            <GlobeIcon size={17} />
            <span>{labels.translationNotice}</span>
          </div>
        )}

        {result.is_demo_preview && (
          <div className="demo-banner" role="status">
            <AlertTriangleIcon size={20} />
            <div>
              <strong>{labels.demoBannerTitle}</strong>
              <p>{labels.demoBannerBody}</p>
            </div>
          </div>
        )}

        {!result.is_demo_preview && isHealthy && (
          <div className="preliminary-banner preliminary-banner--healthy" role="note">
            <CheckDotIcon size={20} />
            <div>
              <strong>{labels.healthyBannerTitle}</strong>
              <p>{labels.healthyBannerText}</p>
            </div>
          </div>
        )}

        {!result.is_demo_preview && !isHealthy && activeResult.preliminary_disclaimer && (
          <div className="preliminary-banner" role="note">
            <AlertTriangleIcon size={20} />
            <div>
              <strong>{labels.preliminaryTitle}</strong>
              <p>{activeResult.preliminary_disclaimer}</p>
              {aiObs?.visual_reasoning && (
                <p className="preliminary-banner__reasoning">
                  <strong>{labels.observedInPhoto}</strong>{' '}
                  {aiObs.visual_reasoning}
                </p>
              )}
            </div>
          </div>
        )}

        {/* A. Unified Compact Summary & Severity / Health Status Card */}
        <article className={`summary-card summary-card--${severityTone}`}>
          <div className="summary-card__top">
            <div className="summary-card__media">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={t('uploadPanel.previewAlt', flowerDisplay)}
                  className="summary-card__img"
                />
              ) : (
                <div className="summary-card__placeholder">
                  {labels.placeholderImg}
                </div>
              )}
            </div>

            <div className="summary-card__body">
              <div className="summary-card__badges">
                <span className="summary-badge summary-badge--crop">
                  {flowerDisplay}
                  {result.flower_identified_by_model
                    ? labels.modelVerifiedSuffix
                    : labels.selectedCropSuffix}
                </span>
                <span
                  className={`summary-badge ${result.is_demo_preview
                    ? 'summary-badge--demo'
                    : isHealthy
                      ? 'summary-badge--healthy'
                      : 'summary-badge--detected'
                    }`}
                >
                  {result.is_demo_preview
                    ? labels.demoUiStatus
                    : activeResult.detection_status}
                </span>
                {activeResult.category && (
                  <span className="summary-badge summary-badge--neutral">
                    {activeResult.category}
                  </span>
                )}
              </div>

              <h2 className="summary-card__disease">{activeResult.disease}</h2>
              {showScientificSubtitle && (
                <p className="summary-card__scientific">
                  {activeResult.scientific_name}
                </p>
              )}

              <p className="summary-card__desc">{activeResult.description}</p>

              {confidencePercent !== null && (
                <div className="confidence-meter">
                  <div className="confidence-meter__top">
                    <span>{labels.modelConfidence}</span>
                    <strong>{confidencePercent}%</strong>
                  </div>
                  <div className="confidence-meter__track" aria-hidden="true">
                    <div
                      className="confidence-meter__fill"
                      style={{
                        width: `${Math.min(100, Math.max(0, confidencePercent))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <aside className="summary-card__status">
              <div className="severity-card__head">
                <span className="severity-card__eyebrow">
                  {isHealthy ? labels.healthStatusHeading : labels.severityHeading}
                </span>
                <span className={`severity-pill severity-pill--${severityTone}`}>
                  {isHealthy
                    ? labels.routineCareBadge
                    : activeResult.severity_label || result.severity}
                </span>
              </div>

              <p className="severity-card__explanation">
                {activeResult.severity_explanation}
              </p>

              {showSeverityClarifyNote && (
                <p className="severity-card__clarify">{labels.severityClarifyNote}</p>
              )}

              <p className="severity-card__source">
                {isHealthy
                  ? labels.healthySourceNote
                  : result.severity_source === 'gemini_vision_preliminary'
                    ? labels.severitySourceGemini
                    : result.severity_source === 'model'
                      ? labels.severitySourceModel
                      : labels.severitySourceKb}
              </p>
            </aside>
          </div>

          {summaryActionBullets.length > 0 && (
            <div className="summary-card__actions">
              <h3 className="summary-card__actions-title">
                {isHealthy
                  ? labels.recommendedRoutineHeading
                  : labels.immediateHeading}
              </h3>
              <ul className="summary-card__actions-grid">
                {summaryActionBullets.map((step) => (
                  <li key={step} className="summary-card__action-item">
                    <CheckDotIcon size={14} />
                    <span>{shortenBullet(step)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        {/* Action Bar */}
        <div className="results-actions-bar">
          <div className="results-tabs" role="tablist" aria-label={labels.tabsAria}>
            {tabs.map((tab) => {
              const isSelected = resolvedTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`results-tab ${isSelected ? 'results-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className="results-tab__badge">{tab.badge}</span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="results-cta-pair">
            <button
              type="button"
              className="btn btn-primary"
              onClick={onAnalyzeAnother}
            >
              <ReplaceIcon size={16} />
              <span>{labels.analyzeAnother}</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="results-panel" role="tabpanel">
          {resolvedTab === 'overview' && (
            <div className="panel-stack">
              {isHealthy ? (
                <div className="healthy-good-section">
                  <h3 className="panel-subheading">
                    {labels.whatLooksGoodHeading}
                  </h3>
                  <div className="info-grid-2 healthy-good-grid">
                    {aiObs?.visual_reasoning && (
                      <div className="info-block info-block--tinted">
                        <h4>{labels.visualObservationLabel}</h4>
                        <p>{aiObs.visual_reasoning}</p>
                      </div>
                    )}
                    <div className="info-block info-block--tinted">
                      <h4>{labels.healthySummaryLabel}</h4>
                      <p>{overview.what_is_it || activeResult.description}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="info-grid-2">
                  <div className="info-block">
                    <h3>{labels.overview.whatIsCondition}</h3>
                    <p>{overview.what_is_it || activeResult.description}</p>
                  </div>
                  <div className="info-block">
                    <h3>{labels.overview.causalAgent}</h3>
                    <p>
                      {overview.causal_agent ||
                        activeResult.scientific_name ||
                        labels.overview.notAvailable}
                    </p>
                  </div>
                  <div className="info-block">
                    <h3>{labels.overview.affectedParts}</h3>
                    <ul className="clean-list">
                      {(overview.affected_parts || []).map((part) => (
                        <li key={part}>
                          <CheckDotIcon size={15} />
                          <span>{part}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="info-block">
                    <h3>{labels.overview.howItSpreads}</h3>
                    <p>
                      {overview.spread_mechanism || labels.overview.notAvailable}
                    </p>
                  </div>
                </div>
              )}

              <div className="divider-line" />

              <div className="additional-section">
                <h3 className="panel-subheading">
                  {labels.overview.envContextHeading}
                </h3>
                <div className="info-grid-2">
                  {additional.favourable_conditions && (
                    <div className="info-block info-block--tinted">
                      <h4>{labels.overview.favourableConditions}</h4>
                      <p>{additional.favourable_conditions}</p>
                    </div>
                  )}

                  {additional.risk_factors?.length > 0 && (
                    <div className="info-block info-block--tinted">
                      <h4>{labels.overview.riskFactors}</h4>
                      <ul className="clean-list">
                        {additional.risk_factors.map((item) => (
                          <li key={item}>
                            <CheckDotIcon size={15} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {additional.mistakes_to_avoid?.length > 0 && (
                    <div className="info-block info-block--tinted">
                      <h4>{labels.overview.commonMistakes}</h4>
                      <ul className="clean-list">
                        {additional.mistakes_to_avoid.map((item) => (
                          <li key={item}>
                            <CheckDotIcon size={15} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              <div className="divider-line" />

              {/* Full Escalation, KCC Helpline & Verified References inside Overview */}
              <section
                ref={escalationRef}
                className={`escalation-card escalation-card--overview ${isHealthy ? 'escalation-card--healthy' : ''
                  }`}
                aria-label={
                  isHealthy ? labels.watchOutHeading : labels.escalationHeading
                }
              >
                <div className="escalation-card__grid">
                  <div className="escalation-card__redflags">
                    <div className="escalation-card__title-row">
                      <ShieldAlertIcon size={20} />
                      <h3>
                        {isHealthy
                          ? labels.watchOutHeading
                          : labels.escalationSubheading}
                      </h3>
                    </div>
                    <ul className="clean-list">
                      {labels.redFlags.map((flag) => (
                        <li key={flag}>
                          <CheckDotIcon size={15} />
                          <span>{flag}</span>
                        </li>
                      ))}
                    </ul>
                    {additional.when_to_consult_expert && (
                      <p className="escalation-card__expert">
                        <strong>{labels.expertConsultLabel}:</strong>{' '}
                        {additional.when_to_consult_expert}
                      </p>
                    )}
                    <p className="escalation-card__kvk">{labels.kvkAdvice}</p>

                    <a href="tel:18001801551" className="escalation-card__kcc">
                      <span className="escalation-card__kcc-icon">
                        <PhoneIcon size={19} />
                      </span>
                      <span className="escalation-card__kcc-body">
                        <strong>{labels.kccTitle}</strong>
                        <span className="escalation-card__kcc-number">
                          {labels.kccNumber}
                        </span>
                        <span className="escalation-card__kcc-hours">
                          {labels.kccHours}
                        </span>
                      </span>
                    </a>
                  </div>

                  <div className="escalation-card__refs">
                    <h3>{labels.referencesSubheading}</h3>
                    {references.length > 0 ? (
                      <ul className="escalation-card__ref-list">
                        {references.map((ref) => (
                          <li key={ref.url || ref.title}>
                            <a
                              href={ref.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="reference-link"
                            >
                              <div>
                                <strong>{ref.title}</strong>
                                <span>{ref.source}</span>
                              </div>
                              <ExternalLinkIcon size={15} />
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="escalation-card__empty-ref">
                        {labels.missingRefPlaceholder}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {!isHealthy && resolvedTab === 'symptoms' && (
            <div className="panel-stack">
              {aiObs?.observed_symptoms?.length > 0 && (
                <div className="info-block info-block--card">
                  <h3>{labels.symptoms.aiObservedHeading}</h3>
                  <ul className="clean-list">
                    {aiObs.observed_symptoms.map((item) => (
                      <li key={item}>
                        <CheckDotIcon size={15} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="info-grid-2">
                <div className="info-block">
                  <h3>{labels.symptoms.verifiedSymptomsHeading}</h3>
                  <p className="info-block__lead">
                    {labels.symptoms.symptomsLead(
                      flowerDisplay,
                      activeResult.disease,
                    )}
                  </p>
                  <ul className="clean-list clean-list--spacious">
                    {(activeResult.symptoms || []).map((symptom) => (
                      <li key={symptom}>
                        <CheckDotIcon size={16} />
                        <span>{symptom}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="info-block">
                  <h3>{labels.symptoms.causesHeading}</h3>
                  <p className="info-block__lead">
                    {labels.symptoms.causesLead}
                  </p>
                  <ul className="clean-list clean-list--spacious">
                    {(activeResult.causes || []).map((cause) => (
                      <li key={cause}>
                        <CheckDotIcon size={16} />
                        <span>{cause}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {!isHealthy && resolvedTab === 'treatment' && (
            <div className="panel-stack">
              <div className="safety-callout">
                <AlertTriangleIcon size={20} />
                <div>
                  <strong>{labels.treatment.safetyTitle}</strong>
                  <p>{labels.treatment.safetyBody}</p>
                </div>
              </div>

              <div className="treatment-grid treatment-grid--balanced">
                {[
                  {
                    title: labels.treatment.groups.immediate_actions,
                    items: treatment.immediate_actions,
                  },
                  {
                    title: labels.treatment.groups.infected_parts_management,
                    items: treatment.infected_parts_management,
                  },
                  {
                    title: labels.treatment.groups.cultural_practices,
                    items: treatment.cultural_practices,
                  },
                  {
                    title: labels.treatment.groups.biological_options,
                    items: treatment.biological_options,
                  },
                  {
                    title: labels.treatment.groups.chemical_options,
                    items: treatment.chemical_options,
                  },
                  {
                    title: labels.treatment.groups.application_instructions,
                    items: treatment.application_instructions,
                  },
                  {
                    title: labels.treatment.groups.precautions,
                    items: treatment.precautions,
                  },
                ]
                  .filter((group) => group.items && group.items.length > 0)
                  .map((group) => (
                    <div key={group.title} className="info-block info-block--card">
                      <h3>{group.title}</h3>
                      <ul className="clean-list">
                        {group.items.map((item) => (
                          <li key={item}>
                            <CheckDotIcon size={15} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {resolvedTab === 'prevention' && (
            <div className="panel-stack">
              <div className="prevention-grid prevention-grid--balanced">
                {[
                  {
                    label: labels.prevention.watering_practices,
                    value: prevention.watering_practices,
                  },
                  {
                    label: labels.prevention.soil_management,
                    value: prevention.soil_management,
                  },
                  {
                    label: labels.prevention.plant_spacing,
                    value: prevention.plant_spacing,
                  },
                  {
                    label: labels.prevention.sunlight_and_ventilation,
                    value: prevention.sunlight_and_ventilation,
                  },
                  {
                    label: labels.prevention.hygiene_and_sanitation,
                    value: prevention.hygiene_and_sanitation,
                  },
                  {
                    label: labels.prevention.regular_inspection,
                    value: prevention.regular_inspection,
                  },
                  {
                    label: labels.prevention.preventive_practices,
                    value: prevention.preventive_practices,
                  },
                ]
                  .filter((item) => Boolean(item.value))
                  .map((item) => (
                    <div key={item.label} className="info-block info-block--card">
                      <h3>{item.label}</h3>
                      <p>{item.value}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {resolvedTab === 'checklist' && (
            <div className="panel-stack">
              <CareChecklist
                buckets={checklistBuckets}
                checkedMap={checkedMap}
                labels={labels}
                isHealthy={isHealthy}
                isDemoPreview={result.is_demo_preview}
                saveError={checklistError}
                onToggleItem={handleToggleChecklistItem}
              />
            </div>
          )}
        </div>

        {resolvedTab !== 'overview' && (
          <div className="urgent-help-bar" role="region" aria-label={labels.urgentHelpLabel}>
            <div className="urgent-help-bar__left">
              <span className="urgent-help-bar__label">{labels.urgentHelpLabel}</span>
              <a href="tel:18001801551" className="urgent-help-bar__call">
                <PhoneIcon size={15} />
                <span>{labels.urgentHelpKcc}</span>
              </a>
            </div>
            <button
              type="button"
              className="urgent-help-bar__jump"
              onClick={handleJumpToEscalation}
            >
              {isHealthy ? labels.viewWatchOutSources : labels.viewRedFlagsSources}
            </button>
          </div>
        )}
      </div>

      {/* Print-only formatted report */}
      <PrintableReport
        result={activeResult}
        englishResult={result}
        previewUrl={previewUrl}
        modelFramework={modelFramework}
        language={language}
        labels={labels}
        checklistBuckets={checklistBuckets}
        checkedMap={checkedMap}
        showSeverityClarifyNote={showSeverityClarifyNote}
      />
    </section>
  )
}
