import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import DiseaseChatWidget from '../components/disease/DiseaseChatWidget'
import DiseaseResultsView from '../components/disease/DiseaseResultsView'
import ImageUploadPanel from '../components/disease/ImageUploadPanel'
import PathologyPreviewModal from '../components/disease/PathologyPreviewModal'
import ReferenceLibraryModal from '../components/disease/ReferenceLibraryModal'
import { resolvePathologyTone } from '../utils/pathologyHelpers'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ClockHistoryIcon,
  InfoCircleIcon,
} from '../components/Icons'
import SprayWindowWidget from '../components/weather/SprayWindowWidget'
import { useLanguage } from '../context/useLanguage'
import { getFlowerById } from '../data/flowers'
import { getLocaleForLanguage } from '../i18n'
import {
  fetchApiHealth,
  fetchDiseaseInfo,
  fetchSavedScan,
  fetchScanHistory,
  fetchSupportedDiseases,
  predictPlantDisease,
} from '../services/diseaseApi'
import './DiseaseDetectionPage.css'

function formatShortScanDate(isoStr, locale) {
  if (!isoStr) return ''
  try {
    const dt = new Date(isoStr)
    if (Number.isNaN(dt.getTime())) return ''
    return dt.toLocaleDateString(locale || undefined, {
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return ''
  }
}

function DiseaseDetectionContent({ flower }) {
  const { language, t } = useLanguage()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const savedReportId = (searchParams.get('reportId') || '').trim()

  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [plantLabel, setPlantLabel] = useState('')
  const [savedThumbnailUrl, setSavedThumbnailUrl] = useState('')
  const [loadedSavedId, setLoadedSavedId] = useState(null)
  const isLoadingSavedReport = Boolean(savedReportId && loadedSavedId !== savedReportId)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [predictionResult, setPredictionResult] = useState(null)
  const [translatedReports, setTranslatedReports] = useState({})
  const [activeReportLang, setActiveReportLang] = useState(null)
  const [errorInfo, setErrorInfo] = useState(null)

  const [modelStatus, setModelStatus] = useState(null)
  const [backendOnline, setBackendOnline] = useState(null)
  const [supportedDiseases, setSupportedDiseases] = useState([])
  const [recentScans, setRecentScans] = useState([])
  const [isRefLibraryOpen, setIsRefLibraryOpen] = useState(false)
  const [activeCatalogModalId, setActiveCatalogModalId] = useState(null)
  const [demoDiseaseName, setDemoDiseaseName] = useState('')
  const [isLoadingDemo, setIsLoadingDemo] = useState(false)

  const activeCatalogModalItem =
    supportedDiseases.find((item) => item.id === activeCatalogModalId) || null

  const handleCloseRefLibrary = useCallback(() => {
    setIsRefLibraryOpen(false)
  }, [])

  const handleClosePreviewModal = useCallback(() => {
    setActiveCatalogModalId(null)
  }, [])

  const flowerName = t(`flowers.${flower.id}.name`)
  const scientificName = t(`flowers.${flower.id}.scientificName`)
  const flowerLower = language === 'en' ? flowerName.toLowerCase() : flowerName
  const locale = getLocaleForLanguage(language)

  useEffect(() => {
    if (!savedReportId) {
      return undefined
    }
    let active = true
    fetchSavedScan(savedReportId)
      .then((data) => {
        if (!active) return
        const scan = data.scan
        if (scan?.report) {
          setPredictionResult(scan.report)
          setSavedThumbnailUrl(scan.thumbnail_url || '')
          setTranslatedReports({})
          setErrorInfo(null)
        } else {
          setErrorInfo({ code: 'SCAN_NOT_FOUND', message: '' })
        }
        setLoadedSavedId(savedReportId)
      })
      .catch((err) => {
        if (!active) return
        setErrorInfo({
          code: err.code || 'SCAN_NOT_FOUND',
          message: err.message,
        })
        setLoadedSavedId(savedReportId)
      })
    return () => {
      active = false
    }
  }, [savedReportId])

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  useEffect(() => {
    let active = true

    fetchApiHealth()
      .then((data) => {
        if (!active) return
        setBackendOnline(true)
        setModelStatus(data.model)
      })
      .catch(() => {
        if (!active) return
        setBackendOnline(false)
        setModelStatus(null)
      })

    return () => {
      active = false
    }
  }, [flower.id])

  useEffect(() => {
    let active = true

    fetchSupportedDiseases(flower.id, language)
      .then((data) => {
        if (!active) return
        const list = data.diseases || []
        setSupportedDiseases(list)
        if (list.length > 0) {
          setDemoDiseaseName((prev) => {
            const matching = list.find(
              (item) => (item.disease_key || item.name) === prev,
            )
            return matching ? prev : list[0].disease_key || list[0].name
          })
        }
      })
      .catch(() => {
        if (!active) return
        setSupportedDiseases([])
      })

    return () => {
      active = false
    }
  }, [flower.id, language])

  useEffect(() => {
    if (savedReportId || predictionResult) {
      return undefined
    }
    let active = true

    fetchScanHistory({ flower: flower.id, limit: 3 })
      .then((data) => {
        if (!active) return
        setRecentScans(Array.isArray(data.scans) ? data.scans.slice(0, 3) : [])
      })
      .catch(() => {
        if (!active) return
        setRecentScans([])
      })

    return () => {
      active = false
    }
  }, [flower.id, savedReportId, predictionResult])

  const handleSelectFile = (file) => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setSavedThumbnailUrl('')
    setErrorInfo(null)
    setPredictionResult(null)
    setTranslatedReports({})
    setActiveReportLang(null)
    if (savedReportId) {
      navigate(`/flower/${flower.id}/disease-detection`, { replace: true })
    }
  }

  const handleRemoveFile = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(null)
    setPreviewUrl('')
    setSavedThumbnailUrl('')
    setErrorInfo(null)
  }

  const handleAnalyzeAnother = () => {
    handleRemoveFile()
    setPlantLabel('')
    setPredictionResult(null)
    setTranslatedReports({})
    setActiveReportLang(null)
    if (savedReportId) {
      navigate(`/flower/${flower.id}/disease-detection`, { replace: true })
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setErrorInfo({
        code: 'NO_IMAGE',
        message: t('detectionPage.errorNoImage'),
      })
      return
    }

    setIsAnalyzing(true)
    setErrorInfo(null)
    setPredictionResult(null)
    setTranslatedReports({})
    setActiveReportLang(null)

    try {
      const response = await predictPlantDisease({
        file: selectedFile,
        flowerId: flower.id,
        plantLabel,
      })
      setActiveReportLang(language)
      setPredictionResult(response)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setErrorInfo({
        code: err.code || 'DEFAULT',
        payload: err.payload || null,
        image: err.payload?.image || null,
        message: err.message || t('apiErrors.DEFAULT'),
      })
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleOpenDemoPreview = async () => {
    if (!demoDiseaseName) return
    setIsLoadingDemo(true)
    setErrorInfo(null)
    setPredictionResult(null)
    setTranslatedReports({})
    setActiveReportLang(null)
    try {
      const info = await fetchDiseaseInfo(demoDiseaseName, flower.id)
      setActiveReportLang(language)
      setPredictionResult({
        ...info,
        confidence: null,
        is_demo_preview: true,
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setErrorInfo({
        code: err.code || 'INFO_ERROR',
        payload: err.payload || null,
        message: err.message || t('apiErrors.INFO_ERROR'),
      })
    } finally {
      setIsLoadingDemo(false)
    }
  }

  const showDiseaseChat = Boolean(
    predictionResult?.success &&
    !predictionResult?.is_demo_preview &&
    !predictionResult?.is_healthy &&
    !predictionResult?.is_inconclusive &&
    modelStatus?.ready,
  )

  return (
    <main className="detection-page">
      <div className="container">
        <div className="detection-page__topbar">
          <Link to={`/flower/${flower.id}`} className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>{t('detectionPage.backDashboard', flowerName)}</span>
          </Link>

          <div
            className={`backend-status ${backendOnline === false
                ? 'backend-status--offline'
                : modelStatus?.ready
                  ? 'backend-status--ready'
                  : 'backend-status--pending'
              }`}
            title={
              modelStatus?.ready && modelStatus?.framework
                ? t('detectionPage.engineTooltip', modelStatus.framework)
                : undefined
            }
          >
            <span className="backend-status__dot" aria-hidden="true" />
            <span>
              {backendOnline === null
                ? t('detectionPage.statusChecking')
                : backendOnline === false
                  ? t('detectionPage.statusOffline')
                  : modelStatus?.ready
                    ? t('detectionPage.statusReady')
                    : t('detectionPage.statusPending')}
            </span>
          </div>
        </div>

        <header className="detection-header">
          <span className="section-eyebrow">
            {t('detectionPage.eyebrow', scientificName)}
          </span>
          <h1 className="section-heading">
            {t('detectionPage.title', flowerName)}
          </h1>
          <p className="section-subtitle">
            {predictionResult
              ? t('detectionPage.subtitleResult', flowerLower)
              : t('detectionPage.subtitleUpload', flowerLower)}
          </p>
        </header>

        {isLoadingSavedReport && !predictionResult ? (
          <div className="catalog-preview" role="status">
            <p className="catalog-preview__desc">{t('history.loadingScanBanner')}</p>
          </div>
        ) : predictionResult ? (
          (() => {
            const currentReportLang = activeReportLang || language
            return (
              <>
                <DiseaseResultsView
                  key={
                    predictionResult.report_id ||
                    `${predictionResult.flower}-${predictionResult.disease}`
                  }
                  result={predictionResult}
                  previewUrl={previewUrl || savedThumbnailUrl}
                  modelFramework={modelStatus?.framework}
                  initialLanguage={currentReportLang}
                  onReportLanguageChange={setActiveReportLang}
                  onTranslatedResult={(langCode, data) =>
                    setTranslatedReports((prev) => ({
                      ...prev,
                      [langCode]: data,
                    }))
                  }
                  onAnalyzeAnother={handleAnalyzeAnother}
                />
                {showDiseaseChat && (
                  <DiseaseChatWidget
                    key={`${predictionResult.flower}-${predictionResult.disease}`}
                    result={predictionResult}
                    reportLanguage={currentReportLang}
                    localizedResult={
                      currentReportLang === 'en'
                        ? null
                        : translatedReports[currentReportLang] || null
                    }
                  />
                )}
              </>
            )
          })()
        ) : (
          <>
            {backendOnline && modelStatus && !modelStatus.ready && supportedDiseases.length > 0 && (
              <section
                className="demo-panel demo-panel--top"
                aria-label={t('detectionPage.demoBadge')}
              >
                <div className="demo-panel__copy">
                  <span className="demo-panel__badge">
                    {t('detectionPage.demoBadge')}
                  </span>
                  <h2>{t('detectionPage.demoTitle')}</h2>
                  <p>{t('detectionPage.demoDesc', flowerLower)}</p>
                </div>

                <div className="demo-panel__controls">
                  <label htmlFor="demo-disease-select" className="demo-panel__label">
                    {t('detectionPage.demoSelectLabel')}
                  </label>
                  <div className="demo-panel__row">
                    <select
                      id="demo-disease-select"
                      className="demo-panel__select"
                      value={demoDiseaseName}
                      onChange={(e) => setDemoDiseaseName(e.target.value)}
                      disabled={isLoadingDemo}
                    >
                      {supportedDiseases.map((item) => (
                        <option
                          key={item.id}
                          value={item.disease_key || item.name}
                        >
                          {item.name} ({item.category})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary demo-panel__btn"
                      onClick={handleOpenDemoPreview}
                      disabled={!demoDiseaseName || isLoadingDemo}
                    >
                      {isLoadingDemo
                        ? t('detectionPage.demoLoadingBtn')
                        : t('detectionPage.demoLoadBtn')}
                    </button>
                  </div>
                </div>
              </section>
            )}

            <ImageUploadPanel
              flowerId={flower.id}
              flowerName={flowerName}
              flowerLower={flowerLower}
              selectedFile={selectedFile}
              previewUrl={previewUrl}
              plantLabel={plantLabel}
              isAnalyzing={isAnalyzing}
              errorInfo={errorInfo}
              modelStatus={modelStatus}
              onSelectFile={handleSelectFile}
              onRemoveFile={handleRemoveFile}
              onPlantLabelChange={setPlantLabel}
              onAnalyze={handleAnalyze}
              onOpenDemoFromAlert={
                supportedDiseases.length > 0 ? handleOpenDemoPreview : undefined
              }
            />

            <div className="detection-weather-dock">
              <SprayWindowWidget compact collapsible defaultOpen={false} />
            </div>

            {recentScans.length > 0 && (
              <section
                className="recent-scans screen-only"
                aria-label={t('detectionPage.recentScansAria', flowerName)}
              >
                <div className="recent-scans__label">
                  <ClockHistoryIcon size={15} />
                  <span>{t('detectionPage.recentScansLabel', flowerName)}</span>
                </div>

                <div className="recent-scans__list">
                  {recentScans.map((scan) => {
                    const statusTone = scan.is_inconclusive
                      ? 'inconclusive'
                      : scan.is_healthy
                        ? 'healthy'
                        : 'detected'
                    const conditionLabel = scan.is_inconclusive
                      ? t('history.needsLookBadge')
                      : scan.is_healthy
                        ? t('history.healthyBadge')
                        : scan.condition_name
                    const shortDate = formatShortScanDate(scan.created_at, locale)

                    return (
                      <Link
                        key={scan.report_id}
                        to={`/flower/${flower.id}/disease-detection?reportId=${encodeURIComponent(scan.report_id)}`}
                        className="recent-scans__pill"
                      >
                        <span
                          className={`recent-scans__dot recent-scans__dot--${statusTone}`}
                          aria-hidden="true"
                        />
                        <span className="recent-scans__cond">{conditionLabel}</span>
                        {scan.plant_label && (
                          <span className="recent-scans__plant">
                            · {scan.plant_label}
                          </span>
                        )}
                        {shortDate && (
                          <span className="recent-scans__date">· {shortDate}</span>
                        )}
                      </Link>
                    )
                  })}
                </div>

                <Link to="/history" className="recent-scans__all">
                  <span>{t('detectionPage.recentScansViewAll')}</span>
                  <ArrowRightIcon size={13} />
                </Link>
              </section>
            )}

            {supportedDiseases.length > 0 && (() => {
              const diseaseCount = supportedDiseases.filter(
                (item) =>
                  !item.is_healthy && resolvePathologyTone(item) !== 'healthy',
              ).length
              return (
                <>
                  <div
                    className="ref-library-bar screen-only"
                    aria-label={t('detectionPage.catalogAria', flowerName)}
                  >
                    <div className="ref-library-bar__info">
                      <InfoCircleIcon size={15} />
                      <span>{t('detectionPage.refBarText', diseaseCount)}</span>
                    </div>

                    <button
                      type="button"
                      className="ref-library-bar__btn"
                      onClick={() => setIsRefLibraryOpen(true)}
                    >
                      <span>{t('detectionPage.refBarBtn')}</span>
                      <ArrowRightIcon size={13} />
                    </button>
                  </div>

                  <ReferenceLibraryModal
                    isOpen={isRefLibraryOpen}
                    isPaused={Boolean(activeCatalogModalItem)}
                    flowerName={flowerName}
                    diseaseCount={diseaseCount}
                    diseases={supportedDiseases}
                    onSelectCondition={(conditionId) =>
                      setActiveCatalogModalId(conditionId)
                    }
                    onClose={handleCloseRefLibrary}
                  />
                </>
              )
            })()}

            <PathologyPreviewModal
              item={activeCatalogModalItem}
              onClose={handleClosePreviewModal}
            />
          </>
        )}
      </div>
    </main>
  )
}

export default function DiseaseDetectionPage() {
  const { flowerId } = useParams()
  const { t } = useLanguage()
  const flower = getFlowerById(flowerId)

  if (!flower) {
    return (
      <main className="detection-page">
        <div className="container detection-page__missing">
          <span className="section-eyebrow">
            {t('detectionPage.unsupportedEyebrow')}
          </span>
          <h1 className="section-heading">{t('detectionPage.notFoundTitle')}</h1>
          <p className="section-subtitle">
            {t('detectionPage.notFoundSubtitle')}
          </p>
          <Link to="/" className="btn btn-primary detection-page__home-btn">
            <ArrowLeftIcon size={17} />
            <span>{t('detectionPage.returnHome')}</span>
          </Link>
        </div>
      </main>
    )
  }

  return <DiseaseDetectionContent key={flower.id} flower={flower} />
}
