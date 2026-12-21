import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'
import {
  getDictionary,
  normalizeLanguageCode,
  resolveLocalizedError,
  SUPPORTED_LANGUAGES,
  translateKey,
} from '../../i18n'
import {
  buildCareChecklist,
  flattenCareChecklistKeys,
  getHealthyRoutineBullets,
  isHealthyReport,
  isPlaceholderScientificName,
} from '../../data/careChecklist'
import {
  deleteTreatmentLog,
  fetchChecklistProgress,
  fetchTreatmentPlan,
  logTreatmentStep,
  saveChecklistItem,
  startTreatmentPlan,
  translateDiseaseReport,
} from '../../services/diseaseApi'
import { buildPreventionEntries } from '../../utils/preventionHelpers'
import {
  formatObservedClue,
  getCauseIconKind,
} from '../../utils/symptomFormatters'
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckDotIcon,
  CloseIcon,
  DropletIcon,
  ExpandIcon,
  ExternalLinkIcon,
  GlobeIcon,
  InfoCircleIcon,
  LeafIcon,
  MicrobeIcon,
  PhoneIcon,
  PrinterIcon,
  ReplaceIcon,
  ScanEyeIcon,
  SearchIcon,
  ShieldAlertIcon,
  SunIcon,
  TargetIcon,
  ThermometerIcon,
  WindIcon,
} from '../Icons'
import CareChecklist from './CareChecklist'
import {
  CauseKindIcon,
  HighlightedCauseText,
} from './CauseDisplayHelpers'
import './DiseaseResultsView.css'
import {
  HighlightedPreventionText,
  PreventionCardIcon,
} from './PreventionDisplayHelpers'
import PrintableReport from './PrintableReport'
import TreatmentPlaybook from './TreatmentPlaybook'

function isSlugLikeText(value) {
  const clean = (value || '').trim()
  if (!clean || /\s/.test(clean)) return false
  if (clean.toLowerCase() === 'inconclusive_or_other') return true
  return /^[a-z0-9]+(?:[-_][a-z0-9]+)+$/i.test(clean)
}

function getSafeObservedText(aiObs, clues = []) {
  const raw = (
    aiObs?.observed_note ||
    aiObs?.visual_reasoning ||
    aiObs?.candidate_differential ||
    ''
  ).trim()
  if (raw && !isSlugLikeText(raw)) return raw
  const usable = (clues || []).filter((item) => item && !isSlugLikeText(item))
  if (usable.length > 0) {
    const joined = usable.slice(0, 3).join('; ')
    return joined.endsWith('.') ? joined : `${joined}.`
  }
  return ''
}

function isInconclusivePayload(activeResult, rawResult) {
  return Boolean(
    activeResult?.is_inconclusive ||
      rawResult?.is_inconclusive ||
      (rawResult?.category || '').trim().toLowerCase() === 'inconclusive' ||
      (rawResult?.disease || '').trim() === 'Needs Closer Look',
  )
}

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

function extractSpreadTags(spreadText, spreadLabels = {}) {
  const raw = (spreadText || '').trim()
  if (!raw) return []
  const rules = [
    { key: 'rainSplash', pattern: /splashing rain|splashing water|rain[- ]?splash/i },
    { key: 'overheadWatering', pattern: /overhead irrigation|overhead watering/i },
    { key: 'soilWaterRunoff', pattern: /saturated soil water|drainage runoff/i },
    { key: 'soilMedia', pattern: /contaminated growing media/i },
    { key: 'leafWetness', pattern: /leaf wetness|free moisture on|condensation on petals|moist petals/i },
    { key: 'highHumidity', pattern: /high nighttime humidity|near-saturated humidity|relative humidity exceeds|humidity fluctuates|high humid nights/i },
    { key: 'airCurrents', pattern: /wind currents|ventilation air|ventilation currents|windborne|airborne conidia|airborne spores|air currents/i },
    { key: 'pruningTools', pattern: /pruning tools|secateurs/i },
    { key: 'toolsAndTrays', pattern: /irrigation trays or tools/i },
    { key: 'plantHandling', pattern: /handling wet plants|worker movement/i },
    { key: 'nurseryStock', pattern: /infected nursery stock/i },
    { key: 'plantDebris', pattern: /fallen leaves|decaying blooms|decaying blossoms|old crop debris|infected leaf debris/i },
  ]
  const seen = new Set()
  const tags = []
  for (const rule of rules) {
    if (rule.pattern.test(raw) && spreadLabels[rule.key] && !seen.has(rule.key)) {
      seen.add(rule.key)
      tags.push(spreadLabels[rule.key])
    }
  }
  return tags.slice(0, 4)
}

function extractEnvMetrics(favText, overviewLabels = {}) {
  const raw = (favText || '').trim()
  if (!raw) return []
  const metrics = []

  const tempMatch = raw.match(
    /(\d+(?:\.\d+)?\s*(?:°C)?\s*[–-]\s*\d+(?:\.\d+)?\s*°C)/i,
  )
  if (tempMatch) {
    metrics.push({
      kind: 'temp',
      label: overviewLabels.metricTempLabel || 'Ideal temp',
      value: tempMatch[1].replace(/\s+/g, ''),
    })
  }

  const wetMatch = raw.match(/(\d+(?:\s*[–-]\s*\d+)?\+?)\s*hours?/i)
  if (wetMatch) {
    metrics.push({
      kind: 'moisture',
      value: `${wetMatch[1].replace(/\s+/g, '')} ${overviewLabels.metricWetnessSuffix || 'hrs wetness'}`,
    })
  }

  const humMatch = raw.match(
    /(above\s+)?(>\s*\d+(?:\.\d+)?%?(?:\s*[–-]\s*\d+(?:\.\d+)?%)?|\d+(?:\.\d+)?%?\s*[–-]\s*\d+(?:\.\d+)?%|\d+(?:\.\d+)?%)/i,
  )
  if (humMatch) {
    const prefix = humMatch[1] && !humMatch[2].startsWith('>') ? '>' : ''
    metrics.push({
      kind: 'moisture',
      value: `${prefix}${humMatch[2].replace(/\s+/g, '')} ${overviewLabels.metricHumiditySuffix || 'humidity'}`,
    })
  }

  return metrics.slice(0, 2)
}

function getDemoChecklistStorageKey(result) {
  const f = (result.flower || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const d = (result.disease || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `floricare_demo_checklist_${f}_${d}`
}

function getDemoPlanStorageKey(result) {
  const f = (result.flower || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const d = (result.disease || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `floricare_demo_treatment_plan_${f}_${d}`
}

const COMPAT_CHECK_ENABLED = true

function evaluateCompatibility(selectedItems) {
  if (selectedItems.length < 2) {
    return { ready: false, warnings: [] }
  }
  const warnings = []
  const hasSulfur = selectedItems.some(
    (item) =>
      item.frac_group === 'M2' ||
      /sulfur|sulphur|gandhak|ಸಲ್ಫರ್|ಗಂಧಕ|गंधक|सल्फर/i.test(item.name || ''),
  )
  const hasOil = selectedItems.some(
    (item) =>
      /\boil\b|\bneem\b|ತೈಲ|ಎಣ್ಣೆ|ಬೇವು|तेल|नीम|कडुलिंब/i.test(item.name || '') ||
      (item.frac_group === 'NC' &&
        !/bicarbonate|ಬೈಕಾರ್ಬೊನೇಟ್|बाइकार्बोनेट/i.test(item.name || '')),
  )
  if (hasSulfur && hasOil) {
    warnings.push({ type: 'sulfur_oil' })
  }

  const hasBio = selectedItems.some((item) => item.tier === 'biological')
  const hasChem = selectedItems.some((item) => item.tier === 'chemical')
  if (hasBio && hasChem) {
    warnings.push({ type: 'bio_chem' })
  }

  const fracCounts = {}
  selectedItems.forEach((item) => {
    const code = (item.frac_group || '').trim()
    if (!code) return
    fracCounts[code] = (fracCounts[code] || 0) + 1
  })
  Object.entries(fracCounts).forEach(([code, count]) => {
    if (count >= 2) {
      warnings.push({ type: 'same_frac', frac: code })
    }
  })

  return { ready: true, warnings }
}

export default function DiseaseResultsView({
  result,
  previewUrl,
  modelFramework = null,
  initialLanguage = null,
  onReportLanguageChange,
  onTranslatedResult,
  onAnalyzeAnother,
}) {
  const { language: siteLanguage } = useLanguage()
  const [reportLang, setReportLang] = useState(() =>
    normalizeLanguageCode(initialLanguage || siteLanguage),
  )
  const reportDict = useMemo(() => getDictionary(reportLang), [reportLang])
  const languages = SUPPORTED_LANGUAGES
  const t = useCallback(
    (keyPath, ...args) => translateKey(reportLang, keyPath, ...args),
    [reportLang],
  )
  const translateError = useCallback(
    (err) => resolveLocalizedError(reportLang, err),
    [reportLang],
  )
  const labels = reportDict.results
  const language = reportLang
  const [activeTab, setActiveTab] = useState('overview')
  const tabsBarRef = useRef(null)
  const [isPhotoZoomOpen, setIsPhotoZoomOpen] = useState(false)
  const [treatmentFilter, setTreatmentFilter] = useState('all')
  const [audience, setAudience] = useState(() => {
    try {
      return window.localStorage.getItem('floricare_audience') === 'farm'
        ? 'farm'
        : 'home'
    } catch {
      return 'home'
    }
  })
  const setupType = audience === 'home' ? 'pots' : 'polyhouse'
  const spreadLevel = 'spreading'
  const handleChangeAudience = (nextAudience) => {
    const clean = nextAudience === 'farm' ? 'farm' : 'home'
    setAudience(clean)
    try {
      window.localStorage.setItem('floricare_audience', clean)
    } catch {
      // Ignore storage quota issues
    }
  }
  const [compatSelection, setCompatSelection] = useState([])
  const [manualLastFrac, setManualLastFrac] = useState(null)
  const [planBundle, setPlanBundle] = useState(() => {
    if (result.is_demo_preview) {
      try {
        const raw = window.localStorage.getItem(getDemoPlanStorageKey(result))
        return raw ? JSON.parse(raw) : { plan: null, logs: [], last_chemical_frac: null }
      } catch {
        return { plan: null, logs: [], last_chemical_frac: null }
      }
    }
    return { plan: null, logs: [], last_chemical_frac: null }
  })
  const [isPlanBusy, setIsPlanBusy] = useState(false)
  const [planError, setPlanError] = useState(false)
  const [translations, setTranslations] = useState({})
  const [translationErrorInfo, setTranslationErrorInfo] = useState(null)
  const [failedLang, setFailedLang] = useState(null)
  const escalationRef = useRef(null)
  const portalsRef = useRef(null)
  const pendingScrollRef = useRef(null)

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
    if (result.is_demo_preview || result.is_inconclusive || !result.report_id) return
    let active = true
    fetchChecklistProgress(result.report_id)
      .then((data) => {
        if (!active) return
        setCheckedMap(data.items || {})
      })
      .catch(() => {
        // Non-blocking: start empty if offline
      })
    fetchTreatmentPlan(result.report_id)
      .then((data) => {
        if (!active) return
        setPlanBundle({
          plan: data.plan || null,
          logs: data.logs || [],
          last_chemical_frac: data.last_chemical_frac || null,
        })
        if (data.plan?.setup_type) {
          try {
            if (!window.localStorage.getItem('floricare_audience')) {
              setAudience(data.plan.setup_type === 'pots' ? 'home' : 'farm')
            }
          } catch {
            // Ignore storage errors
          }
        }
      })
      .catch(() => {
        // Non-blocking: keep empty state if offline
      })
    return () => {
      active = false
    }
  }, [result.is_demo_preview, result.is_inconclusive, result.report_id])

  const isTranslatedView =
    reportLang !== 'en' && Boolean(translations[reportLang])
  const isTranslating =
    reportLang !== 'en' && !translations[reportLang] && failedLang !== reportLang
  const activeResult = isTranslatedView ? translations[reportLang] : result
  const flowerKey = (result.flower || '').trim().toLowerCase()
  const flowerDisplay =
    activeResult.flower_label ||
    (flowerKey ? t(`flowers.${flowerKey}.name`) : '') ||
    result.flower
  const isInconclusive = isInconclusivePayload(activeResult, result)
  const isHealthy = !isInconclusive && isHealthyReport(activeResult, result)
  const resolvedTab =
    isHealthy && (activeTab === 'symptoms' || activeTab === 'treatment')
      ? 'overview'
      : activeTab

  useEffect(() => {
    if (!isPhotoZoomOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsPhotoZoomOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPhotoZoomOpen])

  useEffect(() => {
    if (resolvedTab === 'overview' && pendingScrollRef.current) {
      const target = pendingScrollRef.current
      pendingScrollRef.current = null
      requestAnimationFrame(() => {
        const el = target === 'portals' ? portalsRef.current : escalationRef.current
        el?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    }
  }, [resolvedTab])

  const handleJumpToEscalation = () => {
    pendingScrollRef.current = 'escalation'
    setActiveTab('overview')
  }

  const handleJumpToOverviewPortals = () => {
    pendingScrollRef.current = 'portals'
    setActiveTab('overview')
  }

  const handleNextTabFromOverview = (tabId) => {
    setActiveTab(tabId)
    requestAnimationFrame(() => {
      tabsBarRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    })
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
    if (reportLang === 'en' || translations[reportLang] || failedLang === reportLang) {
      return
    }

    let active = true
    const targetCode = reportLang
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
  }, [reportLang, translations, failedLang, result, onTranslatedResult])

  const handleSelectLanguage = (targetCode) => {
    setTranslationErrorInfo(null)
    setFailedLang(null)
    if (targetCode !== reportLang) {
      setReportLang(targetCode)
      onReportLanguageChange?.(targetCode)
    }
  }

  const persistChecklistMap = async (changesMap) => {
    setChecklistErrorInfo(null)
    const entries = Object.entries(changesMap || {})
    if (entries.length === 0) return

    const previousSnapshot = { ...checkedMap }
    const updatedMap = { ...checkedMap, ...changesMap }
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
      for (const [key, val] of entries) {
        await saveChecklistItem(result.report_id, key, Boolean(val))
      }
    } catch (err) {
      setCheckedMap(previousSnapshot)
      setChecklistErrorInfo({
        code: err.code || 'CHECKLIST_SAVE_ERROR',
        payload: err.payload || null,
        message: err.message,
      })
    }
  }

  const handleToggleChecklistItem = async (itemKey, nextChecked) => {
    await persistChecklistMap({ [itemKey]: nextChecked })
  }

  const handleBulkChecklistChange = async (changesMap) => {
    await persistChecklistMap(changesMap)
  }

  const handlePrintReport = () => {
    window.print()
  }

  const saveDemoPlanBundle = (nextBundle) => {
    setPlanBundle(nextBundle)
    try {
      window.localStorage.setItem(
        getDemoPlanStorageKey(result),
        JSON.stringify(nextBundle),
      )
    } catch {
      // Ignore storage quota restrictions
    }
  }

  const buildDemoPlanObj = (intervalDays) => {
    const now = new Date()
    const reviewDt = new Date(now.getTime() + intervalDays * 86400000)
    return {
      id: 'demo-plan',
      report_id: result.report_id || 'demo',
      flower: result.flower,
      disease_name: result.disease,
      setup_type: setupType,
      spread_level: spreadLevel,
      started_at: now.toISOString().slice(0, 10),
      next_review_date: reviewDt.toISOString().slice(0, 10),
      repeat_interval_days: intervalDays,
      status: 'active',
    }
  }

  const handleMarkStepDone = async ({ actionTier, itemName, fracGroup = null }) => {
    setPlanError(false)
    const intervalDays = 7
    const cleanDate = new Date().toISOString().slice(0, 10)
    const cleanNote = ''

    if (result.is_demo_preview || !result.report_id) {
      const ensuredPlan = planBundle.plan || buildDemoPlanObj(intervalDays)
      const nextLogId =
        (planBundle.logs || []).reduce((maxId, item) => Math.max(maxId, Number(item.id) || 0), 0) + 1
      const nextLog = {
        id: nextLogId,
        plan_id: ensuredPlan.id,
        action_tier: actionTier,
        item_name: itemName,
        frac_group: fracGroup || null,
        performed_at: cleanDate,
        notes: cleanNote,
      }
      const nextLogs = [...(planBundle.logs || []), nextLog]
      const lastChem = [...nextLogs]
        .reverse()
        .find((l) => l.action_tier === 'chemical' && l.frac_group)
      saveDemoPlanBundle({
        plan: ensuredPlan,
        logs: nextLogs,
        last_chemical_frac: lastChem ? lastChem.frac_group : null,
      })
      return true
    }

    setIsPlanBusy(true)
    try {
      if (!planBundle.plan) {
        await startTreatmentPlan({
          reportId: result.report_id,
          flower: result.flower,
          diseaseName: result.disease,
          setupType,
          spreadLevel,
          repeatIntervalDays: intervalDays,
        })
      }
      const data = await logTreatmentStep({
        reportId: result.report_id,
        actionTier,
        itemName,
        fracGroup,
        performedAt: cleanDate,
        notes: cleanNote,
      })
      setPlanBundle({
        plan: data.plan,
        logs: data.logs || [],
        last_chemical_frac: data.last_chemical_frac || null,
      })
      return true
    } catch {
      setPlanError(true)
      return false
    } finally {
      setIsPlanBusy(false)
    }
  }

  const handleUndoLog = async (logId) => {
    setPlanError(false)
    if (result.is_demo_preview || !result.report_id) {
      const nextLogs = (planBundle.logs || []).filter((l) => l.id !== logId)
      const lastChem = [...nextLogs]
        .reverse()
        .find((l) => l.action_tier === 'chemical' && l.frac_group)
      saveDemoPlanBundle({
        ...planBundle,
        logs: nextLogs,
        last_chemical_frac: lastChem ? lastChem.frac_group : null,
      })
      return
    }

    setIsPlanBusy(true)
    try {
      const data = await deleteTreatmentLog(logId)
      setPlanBundle({
        plan: data.plan,
        logs: data.logs || [],
        last_chemical_frac: data.last_chemical_frac || null,
      })
    } catch {
      setPlanError(true)
    } finally {
      setIsPlanBusy(false)
    }
  }

  const toggleCompatItem = (optionObj) => {
    setCompatSelection((prev) => {
      const exists = prev.some((item) => item.id === optionObj.id)
      if (exists) {
        return prev.filter((item) => item.id !== optionObj.id)
      }
      return [...prev, optionObj]
    })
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
  const treatmentsCatalog = activeResult.treatments_catalog || null
  const officialPortals =
    activeResult.official_indian_portals?.length > 0
      ? activeResult.official_indian_portals
      : result.official_indian_portals || []
  const resolvedPortals =
    officialPortals.length > 0
      ? officialPortals
      : labels.treatment.defaultPortals || []
  const prevention = activeResult.prevention_details || {}
  const additional = activeResult.additional_info || {}
  const aiObs = activeResult.ai_observations || null
  const certaintyLabels = labels.certainty || {}
  const rawVisualCertainty = (
    result.ai_observations?.visual_certainty ||
    aiObs?.visual_certainty ||
    ''
  )
    .trim()
    .toLowerCase()
  const showAmbiguousBanner =
    !isInconclusive &&
    !result.is_demo_preview &&
    (rawVisualCertainty === 'ambiguous' || rawVisualCertainty === 'inconclusive')
  const observedClues = (
    aiObs?.observed_visual_clues?.length > 0
      ? aiObs.observed_visual_clues
      : aiObs?.observed_symptoms || []
  )
    .map((clue) => formatObservedClue(clue))
    .filter((clue) => clue && !isSlugLikeText(clue))
  const possibleLookalikes = (aiObs?.possible_lookalikes || []).filter(Boolean)
  const quickChecks = (aiObs?.quick_checks || []).filter(Boolean)
  const candidateDiffText = getSafeObservedText(aiObs, observedClues)
  const retakeTipText =
    aiObs?.retake_tip && !isSlugLikeText(aiObs.retake_tip) ? aiObs.retake_tip : ''
  const rawSeverityExpl = (activeResult.severity_explanation || '').trim()
  const safeSeverityExplanation =
    rawSeverityExpl && !isSlugLikeText(rawSeverityExpl)
      ? rawSeverityExpl
      : isHealthy
        ? labels.healthySourceNote
        : labels.severitySourceKb
  const references =
    activeResult.references?.length > 0
      ? activeResult.references
      : result.references || []
  const showScientificSubtitle =
    !isHealthy &&
    !isPlaceholderScientificName(result.scientific_name) &&
    (language === 'en' || isTranslatedView)

  const snapshotScientificName =
    !isHealthy &&
    !isPlaceholderScientificName(result.scientific_name) &&
    !isPlaceholderScientificName(activeResult.scientific_name) &&
    (language === 'en' || isTranslatedView)
      ? activeResult.scientific_name
      : ''
  const pathogenPillText = [activeResult.category, snapshotScientificName]
    .filter(Boolean)
    .join(' · ')

  const spreadTags = useMemo(
    () =>
      isHealthy
        ? []
        : extractSpreadTags(
            result.overview_details?.spread_mechanism || overview.spread_mechanism,
            labels.overview.spreadTags,
          ),
    [
      isHealthy,
      result.overview_details?.spread_mechanism,
      overview.spread_mechanism,
      labels.overview.spreadTags,
    ],
  )

  const envMetrics = useMemo(
    () =>
      isHealthy
        ? []
        : extractEnvMetrics(
            result.additional_info?.favourable_conditions ||
              additional.favourable_conditions,
            labels.overview,
          ),
    [
      isHealthy,
      result.additional_info?.favourable_conditions,
      additional.favourable_conditions,
      labels.overview,
    ],
  )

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

        {isInconclusive ? (
          <article className="inconclusive-view" aria-live="polite">
            <div className="inconclusive-view__top">
              <div className="summary-card__media">
                {previewUrl ? (
                  <button
                    type="button"
                    className="summary-card__zoom-btn"
                    aria-label={labels.symptoms.zoomPhotoAria}
                    onClick={() => setIsPhotoZoomOpen(true)}
                  >
                    <img
                      src={previewUrl}
                      alt={t('uploadPanel.previewAlt', flowerDisplay)}
                      className="summary-card__img"
                    />
                    <span
                      className="observed-strip__zoom-badge"
                      aria-hidden="true"
                    >
                      <ExpandIcon size={11} />
                    </span>
                  </button>
                ) : (
                  <div className="summary-card__placeholder">
                    {labels.placeholderImg}
                  </div>
                )}
              </div>

              <div className="inconclusive-view__intro">
                <div className="summary-card__badges">
                  <span className="summary-badge summary-badge--crop">
                    {flowerDisplay}
                    {result.flower_identified_by_model
                      ? labels.modelVerifiedSuffix
                      : labels.selectedCropSuffix}
                  </span>
                  <span className="summary-badge summary-badge--inconclusive">
                    {certaintyLabels.inconclusiveBadge}
                  </span>
                </div>

                <h2 className="inconclusive-view__title">
                  {certaintyLabels.inconclusiveTitle}
                </h2>
                <p className="inconclusive-view__subtitle">
                  {certaintyLabels.inconclusiveSubtitle}
                </p>
              </div>

              <div className="inconclusive-view__cta">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onAnalyzeAnother}
                >
                  <ReplaceIcon size={16} />
                  <span>{certaintyLabels.uploadClearerBtn}</span>
                </button>
              </div>
            </div>

            <div className="inconclusive-view__grid">
              <div className="inconclusive-card">
                <div className="inconclusive-card__head">
                  <ScanEyeIcon size={18} />
                  <h3>{certaintyLabels.inconclusiveCluesHeading}</h3>
                </div>
                {observedClues.length > 0 ? (
                  <ul className="inconclusive-clues">
                    {observedClues.map((clue) => (
                      <li key={clue}>{clue}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="inconclusive-card__muted">
                    {certaintyLabels.inconclusiveNoClues}
                  </p>
                )}

                {candidateDiffText && (
                  <div className="inconclusive-card__diff">
                    <strong>{certaintyLabels.inconclusiveReasoningHeading}</strong>
                    <p>{candidateDiffText}</p>
                  </div>
                )}
              </div>

              <div className="inconclusive-card">
                {possibleLookalikes.length > 0 && (
                  <div className="inconclusive-card__block">
                    <div className="inconclusive-card__head">
                      <SearchIcon size={18} />
                      <h3>{certaintyLabels.inconclusiveLookalikesHeading}</h3>
                    </div>
                    <div className="inconclusive-chips">
                      {possibleLookalikes.map((item) => (
                        <span key={item} className="inconclusive-chip">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {quickChecks.length > 0 && (
                  <div className="inconclusive-card__block">
                    <div className="inconclusive-card__head">
                      <CheckDotIcon size={18} />
                      <h3>{certaintyLabels.inconclusiveChecksHeading}</h3>
                    </div>
                    <ul className="inconclusive-checks">
                      {quickChecks.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {retakeTipText && (
                  <div className="inconclusive-retake">
                    <strong>{certaintyLabels.inconclusiveRetakeHeading}</strong>
                    <p>{retakeTipText}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="inconclusive-view__footer">
              <div className="inconclusive-view__help">
                <ShieldAlertIcon size={18} />
                <div>
                  <strong>{certaintyLabels.inconclusiveHelpHeading}</strong>
                  <p>{certaintyLabels.inconclusiveHelpBody}</p>
                </div>
              </div>
              <a href="tel:18001801551" className="urgent-help-bar__call">
                <PhoneIcon size={15} />
                <span>{labels.urgentHelpKcc}</span>
              </a>
            </div>

            {resolvedPortals.length > 0 && (
              <div className="overview-portals-subsection">
                <div className="overview-portals-subsection__head">
                  <h4>{labels.treatment.portalsHeading}</h4>
                  <p>{labels.treatment.overviewPortalsSub}</p>
                </div>
                <div className="portals-grid">
                  {resolvedPortals.map((portal) => (
                    <a
                      key={portal.id || portal.url}
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="portal-card"
                    >
                      <div className="portal-card__head">
                        <strong>{portal.title}</strong>
                        <ExternalLinkIcon size={15} />
                      </div>
                      {portal.description && (
                        <span className="portal-card__desc">
                          {portal.description}
                        </span>
                      )}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </article>
        ) : (
          <>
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
              {candidateDiffText && (
                <p className="preliminary-banner__reasoning">
                  <strong>{labels.observedInPhoto}</strong>{' '}
                  {candidateDiffText}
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
                <button
                  type="button"
                  className="summary-card__zoom-btn"
                  aria-label={labels.symptoms.zoomPhotoAria}
                  onClick={() => setIsPhotoZoomOpen(true)}
                >
                  <img
                    src={previewUrl}
                    alt={t('uploadPanel.previewAlt', flowerDisplay)}
                    className="summary-card__img"
                  />
                  <span
                    className="observed-strip__zoom-badge"
                    aria-hidden="true"
                  >
                    <ExpandIcon size={11} />
                  </span>
                </button>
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

              {!isHealthy && labels.severityScale && (() => {
                const activeSegments =
                  severityTone === 'high' ? 3 : severityTone === 'moderate' ? 2 : 1
                const scaleSteps = [
                  { id: 'low', idx: 1, label: labels.severityScale.low },
                  { id: 'moderate', idx: 2, label: labels.severityScale.moderate },
                  { id: 'high', idx: 3, label: labels.severityScale.high },
                ]
                return (
                  <div
                    className="severity-meter"
                    aria-label={labels.severityScale.aria}
                  >
                    <div className="severity-meter__bars" aria-hidden="true">
                      {scaleSteps.map((step) => (
                        <span
                          key={step.id}
                          className={`severity-meter__seg ${
                            step.idx <= activeSegments
                              ? `severity-meter__seg--${severityTone}`
                              : ''
                          }`}
                        />
                      ))}
                    </div>
                    <div className="severity-meter__labels">
                      {scaleSteps.map((step) => (
                        <span
                          key={step.id}
                          className={
                            step.idx === activeSegments
                              ? `is-active is-active--${severityTone}`
                              : ''
                          }
                        >
                          {step.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })()}

              <p className="severity-card__explanation">
                {safeSeverityExplanation}
              </p>

              {showSeverityClarifyNote && (
                <p className="severity-card__clarify">{labels.severityClarifyNote}</p>
              )}

              {(isHealthy ||
                result.is_demo_preview ||
                !activeResult.preliminary_disclaimer ||
                result.severity_source !== 'gemini_vision_preliminary') && (
                <p className="severity-card__source">
                  {isHealthy
                    ? labels.healthySourceNote
                    : result.severity_source === 'gemini_vision_preliminary'
                      ? labels.severitySourceGemini
                      : result.severity_source === 'model'
                        ? labels.severitySourceModel
                        : labels.severitySourceKb}
                </p>
              )}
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
                    <ArrowRightIcon size={13} />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        {showAmbiguousBanner && (
          <div
            className="certainty-banner certainty-banner--ambiguous"
            role="note"
          >
            <AlertTriangleIcon size={19} />
            <div className="certainty-banner__content">
              <strong>{certaintyLabels.ambiguousBannerTitle}</strong>
              <p className="certainty-banner__summary">
                {activeResult.preliminary_disclaimer && candidateDiffText
                  ? certaintyLabels.ambiguousBannerFallback
                  : candidateDiffText || certaintyLabels.ambiguousBannerFallback}
              </p>
              {possibleLookalikes.length > 0 && (
                <p className="certainty-banner__meta">
                  <strong>{certaintyLabels.ambiguousLookalikesPrefix}</strong>{' '}
                  {possibleLookalikes.join(', ')}
                </p>
              )}
              {quickChecks.length > 0 && (
                <div className="certainty-banner__checks">
                  <span>{certaintyLabels.ambiguousQuickChecksTitle}:</span>
                  <ul>
                    {quickChecks.slice(0, 3).map((chk) => (
                      <li key={chk}>{chk}</li>
                    ))}
                  </ul>
                </div>
              )}
              {retakeTipText && (
                <p className="certainty-banner__tip">
                  <strong>{certaintyLabels.ambiguousRetakeTipPrefix}</strong>{' '}
                  {retakeTipText}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Action Bar */}
        <div ref={tabsBarRef} className="results-actions-bar">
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
            <div className="panel-stack overview-panel">
              {isHealthy ? (
                <section
                  className="overview-section"
                  aria-label={labels.whatLooksGoodHeading}
                >
                  <h3 className="panel-subheading">
                    {labels.whatLooksGoodHeading}
                  </h3>
                  <div className="snapshot-grid healthy-good-grid">
                    {aiObs?.visual_reasoning && (
                      <article className="snapshot-card snapshot-card--tinted">
                        <div className="snapshot-card__head">
                          <span className="snapshot-card__icon">
                            <InfoCircleIcon size={16} />
                          </span>
                          <h4>{labels.visualObservationLabel}</h4>
                        </div>
                        <p className="snapshot-card__text">
                          {aiObs.visual_reasoning}
                        </p>
                      </article>
                    )}
                    <article className="snapshot-card snapshot-card--tinted">
                      <div className="snapshot-card__head">
                        <span className="snapshot-card__icon">
                          <LeafIcon size={16} />
                        </span>
                        <h4>{labels.healthySummaryLabel}</h4>
                      </div>
                      <p className="snapshot-card__text">
                        {overview.what_is_it || activeResult.description}
                      </p>
                    </article>
                  </div>
                </section>
              ) : (
                <section
                  className="overview-section"
                  aria-label={labels.overview.snapshotHeading}
                >
                  <h3 className="panel-subheading">
                    {labels.overview.snapshotHeading}
                  </h3>
                  <div className="snapshot-grid">
                    <article className="snapshot-card">
                      <div className="snapshot-card__head">
                        <span className="snapshot-card__icon">
                          <InfoCircleIcon size={16} />
                        </span>
                        <h3>{labels.overview.whatIsCondition}</h3>
                      </div>
                      {pathogenPillText && (
                        <span className="snapshot-pathogen-pill">
                          {pathogenPillText}
                        </span>
                      )}
                      <p className="snapshot-card__text">
                        {overview.what_is_it || activeResult.description}
                      </p>
                    </article>

                    {(overview.causal_agent || activeResult.scientific_name) && (
                      <article className="snapshot-card">
                        <div className="snapshot-card__head">
                          <span className="snapshot-card__icon">
                            <MicrobeIcon size={16} />
                          </span>
                          <h3>{labels.overview.causalAgent}</h3>
                        </div>
                        <p className="snapshot-card__text">
                          {overview.causal_agent || activeResult.scientific_name}
                        </p>
                      </article>
                    )}

                    {(overview.affected_parts || []).length > 0 && (
                      <article className="snapshot-card">
                        <div className="snapshot-card__head">
                          <span className="snapshot-card__icon">
                            <TargetIcon size={16} />
                          </span>
                          <h3>{labels.overview.affectedParts}</h3>
                        </div>
                        <div className="snapshot-chips">
                          {(overview.affected_parts || []).map((part) => (
                            <span key={part} className="snapshot-chip">
                              {part}
                            </span>
                          ))}
                        </div>
                      </article>
                    )}

                    {overview.spread_mechanism && (
                      <article className="snapshot-card">
                        <div className="snapshot-card__head">
                          <span className="snapshot-card__icon">
                            <WindIcon size={16} />
                          </span>
                          <h3>{labels.overview.howItSpreads}</h3>
                        </div>
                        <p className="snapshot-card__text">
                          {overview.spread_mechanism}
                        </p>
                        {spreadTags.length > 0 && (
                          <div className="snapshot-chips snapshot-chips--spread">
                            {spreadTags.map((tag) => (
                              <span
                                key={tag}
                                className="snapshot-chip snapshot-chip--spread"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </article>
                    )}
                  </div>
                </section>
              )}

              {(additional.favourable_conditions ||
                additional.risk_factors?.length > 0 ||
                additional.mistakes_to_avoid?.length > 0) && (
                <>
                  <div className="divider-line" />

                  <section
                    className="additional-section"
                    aria-label={labels.overview.envContextHeading}
                  >
                <h3 className="panel-subheading">
                  {labels.overview.envContextHeading}
                </h3>

                <div className="env-watch-grid">
                  {additional.favourable_conditions && (
                    <article className="env-card">
                      <div className="snapshot-card__head">
                        <span className="snapshot-card__icon">
                          <SunIcon size={16} />
                        </span>
                        <h4>{labels.overview.favourableConditions}</h4>
                      </div>
                      {envMetrics.length > 0 && (
                        <div className="env-metrics-row">
                          {envMetrics.map((metric) => (
                            <span
                              key={`${metric.kind}-${metric.value}`}
                              className={`env-metric-chip env-metric-chip--${metric.kind}`}
                            >
                              {metric.kind === 'temp' ? (
                                <ThermometerIcon size={14} />
                              ) : (
                                <DropletIcon size={14} />
                              )}
                              <span>
                                {metric.label
                                  ? `${metric.label}: ${metric.value}`
                                  : metric.value}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="snapshot-card__text">
                        {additional.favourable_conditions}
                      </p>
                    </article>
                  )}

                  {additional.risk_factors?.length > 0 && (
                    <article className="env-card">
                      <div className="snapshot-card__head snapshot-card__head--amber">
                        <span className="snapshot-card__icon snapshot-card__icon--amber">
                          <AlertTriangleIcon size={16} />
                        </span>
                        <h4>{labels.overview.riskFactors}</h4>
                      </div>
                      <ul className="risk-watch-list">
                        {additional.risk_factors.map((item) => (
                          <li key={item}>
                            <span
                              className="risk-watch-list__dot"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  )}
                </div>

                {additional.mistakes_to_avoid?.length > 0 && (
                  <article className="mistakes-panel">
                    <div className="snapshot-card__head snapshot-card__head--coral">
                      <span className="snapshot-card__icon snapshot-card__icon--coral">
                        <CloseIcon size={14} />
                      </span>
                      <h4>{labels.overview.commonMistakes}</h4>
                    </div>
                    <div
                      className={`mistakes-grid mistakes-grid--${Math.min(
                        additional.mistakes_to_avoid.length,
                        3,
                      )}`}
                    >
                      {additional.mistakes_to_avoid.map((item) => (
                        <div key={item} className="mistake-mini-card">
                          <span
                            className="mistake-mini-card__badge"
                            aria-hidden="true"
                          >
                            <CloseIcon size={11} />
                          </span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </article>
                )}
                  </section>
                </>
              )}

              <div className="divider-line" />

              {/* Balanced Escalation, Merged KVK/KCC Banner & Verified References */}
              <section
                ref={escalationRef}
                className={`escalation-card escalation-card--overview ${
                  isHealthy ? 'escalation-card--healthy' : ''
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
                    <ul className="escalation-flag-list">
                      {labels.redFlags.map((flag) => (
                        <li key={flag}>
                          <span
                            className="escalation-flag-list__dot"
                            aria-hidden="true"
                          />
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
                              <div className="reference-link__text">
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

                <div className="escalation-banner-row">
                  <p className="escalation-banner-row__kvk">
                    {labels.kvkAdvice}
                  </p>
                  <a href="tel:18001801551" className="escalation-banner-row__kcc">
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

                {resolvedPortals.length > 0 && (
                  <div
                    ref={portalsRef}
                    className="overview-portals-subsection"
                  >
                    <div className="overview-portals-subsection__head">
                      <h4>{labels.treatment.portalsHeading}</h4>
                      <p>{labels.treatment.overviewPortalsSub}</p>
                    </div>
                    <div className="portals-grid">
                      {resolvedPortals.map((portal) => (
                        <a
                          key={portal.id || portal.url}
                          href={portal.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="portal-card"
                        >
                          <div className="portal-card__head">
                            <strong>{portal.title}</strong>
                            <ExternalLinkIcon size={15} />
                          </div>
                          {portal.description && (
                            <span className="portal-card__desc">
                              {portal.description}
                            </span>
                          )}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <nav
                className="overview-next-bar overview-next-bar--end-only"
                aria-label={labels.overview.nextStepAria}
              >
                {isHealthy ? (
                  <button
                    type="button"
                    className="btn btn-primary overview-next-bar__next--end"
                    onClick={() => handleNextTabFromOverview('prevention')}
                  >
                    <span>{labels.overview.nextHealthyPreventionBtn}</span>
                    <ArrowRightIcon size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary overview-next-bar__next--end"
                    onClick={() => handleNextTabFromOverview('symptoms')}
                  >
                    <span>{labels.overview.nextSymptomsBtn}</span>
                    <ArrowRightIcon size={16} />
                  </button>
                )}
              </nav>
            </div>
          )}

          {!isHealthy && resolvedTab === 'symptoms' && (() => {
            const observedSigns = (aiObs?.observed_symptoms || [])
              .map(formatObservedClue)
              .filter(Boolean)
            const symptomsList = activeResult.symptoms || []
            const causesList = activeResult.causes || []
            const englishCausesList = result.causes || []

            return (
              <div className="panel-stack symptoms-panel">
                <section
                  className="observed-strip"
                  aria-label={labels.symptoms.aiObservedHeading}
                >
                  <div className="observed-strip__media">
                    {previewUrl ? (
                      <button
                        type="button"
                        className="observed-strip__zoom-btn"
                        aria-label={labels.symptoms.zoomPhotoAria}
                        onClick={() => setIsPhotoZoomOpen(true)}
                      >
                        <img
                          src={previewUrl}
                          alt={t('uploadPanel.previewAlt', flowerDisplay)}
                          className="observed-strip__thumb"
                        />
                        <span
                          className="observed-strip__zoom-badge"
                          aria-hidden="true"
                        >
                          <ExpandIcon size={12} />
                        </span>
                      </button>
                    ) : (
                      <div
                        className="observed-strip__badge"
                        aria-hidden="true"
                      >
                        <ScanEyeIcon size={26} />
                      </div>
                    )}
                  </div>

                  <div className="observed-strip__body">
                    <div className="observed-strip__head">
                      <h3>{labels.symptoms.aiObservedHeading}</h3>
                      {observedSigns.length > 0 && (
                        <span className="observed-strip__count">
                          {labels.symptoms.cluesCountBadge(observedSigns.length)}
                        </span>
                      )}
                    </div>

                    {observedSigns.length > 0 ? (
                      <>
                        <div className="observed-chips">
                          {observedSigns.map((item) => (
                            <span key={item} className="observed-chip">
                              <span
                                className="observed-chip__icon"
                                aria-hidden="true"
                              >
                                <ScanEyeIcon size={13} />
                              </span>
                              <span>{item}</span>
                            </span>
                          ))}
                        </div>
                        <p className="observed-strip__micro">
                          {labels.symptoms.aiObservedMicro}
                        </p>
                      </>
                    ) : (
                      <p className="observed-strip__empty">
                        {labels.symptoms.aiObservedEmpty}
                      </p>
                    )}
                  </div>
                </section>

                <div className="symptoms-causes-grid">
                  <article className="symptoms-card symptoms-card--verified">
                    <div className="symptoms-card__head">
                      <div className="symptoms-card__title-group">
                        <span className="symptoms-card__icon symptoms-card__icon--sage">
                          <SearchIcon size={16} />
                        </span>
                        <div>
                          <h3>{labels.symptoms.verifiedSymptomsHeading}</h3>
                          <p className="symptoms-card__sub">
                            {labels.symptoms.referenceSubtitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    <ul className="symptom-ref-list">
                      {symptomsList.map((symptom, idx) => (
                        <li key={symptom} className="symptom-ref-row">
                          <span
                            className="symptom-ref-row__num"
                            aria-hidden="true"
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="symptom-ref-row__text">
                            {symptom}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>

                  <article className="symptoms-card symptoms-card--causes">
                    <div className="symptoms-card__head">
                      <div className="symptoms-card__title-group">
                        <span className="symptoms-card__icon symptoms-card__icon--amber">
                          <DropletIcon size={16} />
                        </span>
                        <div>
                          <h3>{labels.symptoms.causesHeading}</h3>
                          <p className="symptoms-card__sub">
                            {labels.symptoms.causesSubtitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    <ul className="causes-trigger-list">
                      {causesList.map((cause, idx) => {
                        const iconKind = getCauseIconKind(
                          englishCausesList[idx] || cause,
                        )
                        return (
                          <li key={cause} className="cause-trigger-row">
                            <span
                              className={`cause-trigger-row__icon cause-trigger-row__icon--${iconKind}`}
                              aria-hidden="true"
                            >
                              <CauseKindIcon
                                kind={iconKind}
                                size={15}
                                dotClassName="cause-trigger-row__dot"
                              />
                            </span>
                            <span className="cause-trigger-row__text">
                              <HighlightedCauseText text={cause} />
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </article>
                </div>

                <nav
                  className="overview-next-bar symptoms-next-bar"
                  aria-label={labels.symptoms.symptomsNextAria}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleNextTabFromOverview('overview')}
                  >
                    <ArrowLeftIcon size={16} />
                    <span>{labels.symptoms.backToOverviewBtn}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleNextTabFromOverview('treatment')}
                  >
                    <span>{labels.symptoms.nextTreatmentBtn}</span>
                    <ArrowRightIcon size={16} />
                  </button>
                </nav>
              </div>
            )
          })()}

          {!isHealthy && resolvedTab === 'treatment' && (() => {
            const effectiveLastFrac =
              manualLastFrac !== null
                ? manualLastFrac
                : planBundle.last_chemical_frac || ''
            const bioList = treatmentsCatalog?.biological || []
            const chemList = treatmentsCatalog?.chemical || []
            const compatOptions = [
              ...bioList.map((b, idx) => ({
                id: `bio-${idx}`,
                tier: 'biological',
                name: b.name,
                frac_group: b.frac_group || null,
              })),
              ...(treatmentFilter === 'all'
                ? chemList.map((c, idx) => ({
                  id: `chem-${idx}`,
                  tier: 'chemical',
                  name: c.active_ingredient,
                  frac_group: c.frac_group || null,
                }))
                : []),
            ]
            const activeCompatItems = compatSelection.filter((sel) =>
              compatOptions.some((opt) => opt.id === sel.id),
            )
            const compatEval = evaluateCompatibility(activeCompatItems)
            const planLogs = planBundle.logs || []

            return (
              <div className="panel-stack">
                <TreatmentPlaybook
                  key={`${result.report_id || 'demo'}-${flowerKey}-${result.disease || ''}`}
                  labels={labels}
                  reportLanguage={reportLang}
                  flowerKey={flowerKey}
                  displayFlower={flowerDisplay}
                  displayDisease={activeResult.disease || result.disease}
                  rawFlower={result.flower}
                  rawDisease={result.disease}
                  englishCatalog={result.treatments_catalog || null}
                  treatmentsCatalog={treatmentsCatalog}
                  treatment={treatment}
                  treatmentFilter={treatmentFilter}
                  setTreatmentFilter={setTreatmentFilter}
                  audience={audience}
                  onChangeAudience={handleChangeAudience}
                  onJumpToOverviewPortals={handleJumpToOverviewPortals}
                  planLogs={planLogs}
                  isPlanBusy={isPlanBusy}
                  planError={planError}
                  isDemoPreview={Boolean(result.is_demo_preview)}
                  handleMarkStepDone={handleMarkStepDone}
                  handleUndoLog={handleUndoLog}
                  compatOptions={COMPAT_CHECK_ENABLED ? compatOptions : []}
                  activeCompatItems={activeCompatItems}
                  compatEval={compatEval}
                  toggleCompatItem={toggleCompatItem}
                  clearCompatSelection={() => setCompatSelection([])}
                  effectiveLastFrac={effectiveLastFrac}
                  lastChemicalFrac={planBundle.last_chemical_frac}
                  manualLastFrac={manualLastFrac}
                  setManualLastFrac={setManualLastFrac}
                />

                <nav
                  className="overview-next-bar treatment-next-bar"
                  aria-label={labels.treatment.treatmentNextAria}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleNextTabFromOverview('symptoms')}
                  >
                    <ArrowLeftIcon size={16} />
                    <span>{labels.treatment.backToSymptomsBtn}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleNextTabFromOverview('prevention')}
                  >
                    <span>{labels.treatment.nextPreventionBtn}</span>
                    <ArrowRightIcon size={16} />
                  </button>
                </nav>
              </div>
            )
          })()}
          {resolvedTab === 'prevention' && (() => {
            const preventionItems = buildPreventionEntries(
              prevention,
              result.prevention_details || {},
              labels.prevention,
            )
            const hasOddFeatureCard =
              preventionItems.length > 1 && preventionItems.length % 2 === 1

            return (
              <div className="panel-stack prevention-panel">
                <section
                  className="prevention-header-strip"
                  aria-label={labels.prevention.headerTitle}
                >
                  <div className="prevention-header-strip__info">
                    <div className="prevention-header-strip__title-row">
                      <h3>{labels.prevention.headerTitle}</h3>
                      {preventionItems.length > 0 && (
                        <span className="prevention-header-strip__count">
                          {labels.prevention.habitsCountBadge(
                            preventionItems.length,
                          )}
                        </span>
                      )}
                    </div>
                    <p className="prevention-header-strip__sub">
                      {isHealthy
                        ? labels.prevention.headerSubtitleHealthy
                        : labels.prevention.headerSubtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary prevention-header-strip__cta"
                    onClick={() => handleNextTabFromOverview('checklist')}
                  >
                    <span>{labels.prevention.trackChecklistBtn}</span>
                    <ArrowRightIcon size={15} />
                  </button>
                </section>

                <div className="prevention-hub-grid">
                  {preventionItems.map((item, idx) => {
                    const isFeatureCard =
                      hasOddFeatureCard && idx === preventionItems.length - 1
                    if (isFeatureCard) {
                      return (
                        <article
                          key={item.key}
                          className={`prevention-habit-card prevention-habit-card--${item.tone} prevention-habit-card--feature`}
                        >
                          <span
                            className={`prevention-habit-card__icon prevention-habit-card__icon--feature prevention-habit-card__icon--${item.tone}`}
                            aria-hidden="true"
                          >
                            <PreventionCardIcon
                              entryKey={item.key}
                              isHarvestTopic={item.isHarvestTopic}
                              size={20}
                            />
                          </span>
                          <div className="prevention-habit-card__feature-main">
                            <div className="prevention-habit-card__feature-head">
                              <h4>{item.label}</h4>
                              {item.cadenceLabel && (
                                <span
                                  className={`prevention-cadence-pill prevention-cadence-pill--${item.tone}`}
                                >
                                  {item.cadenceLabel}
                                </span>
                              )}
                            </div>
                            <p className="prevention-habit-card__body">
                              <HighlightedPreventionText text={item.value} />
                            </p>
                          </div>
                        </article>
                      )
                    }

                    return (
                      <article
                        key={item.key}
                        className={`prevention-habit-card prevention-habit-card--${item.tone}`}
                      >
                        <div className="prevention-habit-card__top">
                          <div className="prevention-habit-card__heading">
                            <span
                              className={`prevention-habit-card__icon prevention-habit-card__icon--${item.tone}`}
                              aria-hidden="true"
                            >
                              <PreventionCardIcon
                                entryKey={item.key}
                                isHarvestTopic={item.isHarvestTopic}
                                size={18}
                              />
                            </span>
                            <h4>{item.label}</h4>
                          </div>
                          {item.cadenceLabel && (
                            <span
                              className={`prevention-cadence-pill prevention-cadence-pill--${item.tone}`}
                            >
                              {item.cadenceLabel}
                            </span>
                          )}
                        </div>
                        <p className="prevention-habit-card__body">
                          <HighlightedPreventionText text={item.value} />
                        </p>
                      </article>
                    )
                  })}
                </div>

                <nav
                  className="overview-next-bar prevention-next-bar"
                  aria-label={labels.prevention.preventionNextAria}
                >
                  {isHealthy ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleNextTabFromOverview('overview')}
                    >
                      <ArrowLeftIcon size={16} />
                      <span>{labels.symptoms.backToOverviewBtn}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleNextTabFromOverview('treatment')}
                    >
                      <ArrowLeftIcon size={16} />
                      <span>{labels.prevention.backToTreatmentBtn}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleNextTabFromOverview('checklist')}
                  >
                    <span>{labels.prevention.openChecklistBtn}</span>
                    {checklistTotal > 0 && (
                      <span className="next-bar__count-pill">
                        {checklistDone}/{checklistTotal}
                      </span>
                    )}
                    <ArrowRightIcon size={16} />
                  </button>
                </nav>
              </div>
            )
          })()}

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
                onBulkToggleItems={handleBulkChecklistChange}
                onBackToPrevention={() => handleNextTabFromOverview('prevention')}
                onDownloadPdf={handlePrintReport}
                showDownloadPdf={!result.is_demo_preview}
                isTranslating={isTranslating}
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
          </>
        )}
      </div>

      {/* Tap-to-zoom modal for uploaded plant photo */}
      {isPhotoZoomOpen && previewUrl && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={labels.symptoms.zoomModalAria}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsPhotoZoomOpen(false)
            }
          }}
        >
          <div className="photo-lightbox__frame">
            <button
              type="button"
              className="photo-lightbox__close"
              aria-label={labels.symptoms.zoomCloseAria}
              onClick={() => setIsPhotoZoomOpen(false)}
            >
              <CloseIcon size={18} />
            </button>
            <img
              src={previewUrl}
              alt={t('uploadPanel.previewAlt', flowerDisplay)}
              className="photo-lightbox__img"
            />
          </div>
        </div>
      )}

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
        treatmentFilter={treatmentFilter}
        audience={audience}
        resolvedPortals={resolvedPortals}
        treatmentLogs={planBundle.logs || []}
        showSeverityClarifyNote={showSeverityClarifyNote}
      />
    </section>
  )
}
