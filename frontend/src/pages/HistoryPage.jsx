import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CompareScansModal from '../components/history/CompareScansModal'
import {
  AlertTriangleIcon,
  CheckDotIcon,
  ClockHistoryIcon,
  GitCompareIcon,
  LeafIcon,
  ScanEyeIcon,
  TrashIcon,
} from '../components/Icons'
import SprayWindowWidget from '../components/weather/SprayWindowWidget'
import { useLanguage } from '../context/useLanguage'
import { getLocaleForLanguage } from '../i18n'
import {
  compareSavedScans,
  deleteSavedScan,
  fetchScanHistory,
} from '../services/diseaseApi'
import './HistoryPage.css'

function formatHistoryDate(isoStr, locale) {
  if (!isoStr) return ''
  try {
    const dt = new Date(isoStr)
    if (Number.isNaN(dt.getTime())) return isoStr
    return dt.toLocaleString(locale || undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return isoStr
  }
}

export default function HistoryPage() {
  const { language, t, translateError } = useLanguage()
  const locale = getLocaleForLanguage(language)
  const navigate = useNavigate()

  const [flowerFilter, setFlowerFilter] = useState('all')
  const [scans, setScans] = useState([])
  const [loadedFilter, setLoadedFilter] = useState(null)
  const [errorInfo, setErrorInfo] = useState(null)
  const isLoading = loadedFilter !== flowerFilter

  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const [compareMode, setCompareMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [isComparing, setIsComparing] = useState(false)
  const [comparisonData, setComparisonData] = useState(null)
  const [compareError, setCompareError] = useState('')
  const [isCompareOpen, setIsCompareOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchScanHistory({ flower: flowerFilter, limit: 50 })
      .then((data) => {
        if (!active) return
        setScans(data.scans || [])
        setErrorInfo(null)
        setLoadedFilter(flowerFilter)
      })
      .catch((err) => {
        if (!active) return
        setErrorInfo({
          code: err.code || 'HISTORY_LOAD_ERROR',
          message: err.message,
        })
        setLoadedFilter(flowerFilter)
      })
    return () => {
      active = false
    }
  }, [flowerFilter])

  const handleToggleCompareMode = () => {
    setCompareMode((prev) => !prev)
    setSelectedIds([])
  }

  const handleSelectForCompare = (reportId) => {
    setSelectedIds((prev) => {
      if (prev.includes(reportId)) {
        return prev.filter((id) => id !== reportId)
      }
      if (prev.length >= 2) {
        return [prev[1], reportId]
      }
      return [...prev, reportId]
    })
  }

  const handleRunCompare = async () => {
    if (selectedIds.length !== 2) return
    const first = scans.find((s) => s.report_id === selectedIds[0])
    const second = scans.find((s) => s.report_id === selectedIds[1])
    let fromId = selectedIds[0]
    let toId = selectedIds[1]
    if (first && second && first.created_at > second.created_at) {
      fromId = second.report_id
      toId = first.report_id
    }

    setIsCompareOpen(true)
    setIsComparing(true)
    setCompareError('')
    setComparisonData(null)
    try {
      const data = await compareSavedScans(fromId, toId)
      setComparisonData(data.comparison)
    } catch (err) {
      setCompareError(translateError(err))
    } finally {
      setIsComparing(false)
    }
  }

  const handleConfirmDelete = async (reportId) => {
    setDeletingId(reportId)
    setErrorInfo(null)
    try {
      await deleteSavedScan(reportId)
      setScans((prev) => prev.filter((s) => s.report_id !== reportId))
      setSelectedIds((prev) => prev.filter((id) => id !== reportId))
      setConfirmDeleteId(null)
    } catch (err) {
      setErrorInfo({
        code: err.code || 'SCAN_DELETE_ERROR',
        message: err.message,
      })
    } finally {
      setDeletingId(null)
    }
  }

  const handleOpenReport = (scan) => {
    const flowerSlug = (scan.flower || 'rose').trim().toLowerCase()
    navigate(
      `/flower/${encodeURIComponent(flowerSlug)}/disease-detection?reportId=${encodeURIComponent(scan.report_id)}`,
    )
  }

  const handleGoSelectFlower = () => {
    navigate('/', { state: { scrollTo: 'choose-flower' } })
  }

  return (
    <main className="history-page screen-only">
      <div className="container">
        <header className="history-header">
          <span className="section-eyebrow">
            <ClockHistoryIcon size={15} />
            <span>{t('history.eyebrow')}</span>
          </span>
          <h1 className="section-heading">{t('history.title')}</h1>
          <p className="section-subtitle">{t('history.subtitle')}</p>
        </header>

        <SprayWindowWidget collapsible defaultOpen={false} />

        <div className="history-toolbar">
          <div className="history-filters" role="group" aria-label={t('history.title')}>
            {[
              { id: 'all', label: t('history.filterAll') },
              { id: 'rose', label: t('history.filterRose') },
              { id: 'gerbera', label: t('history.filterGerbera') },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`history-filter-pill ${
                  flowerFilter === opt.id ? 'is-active' : ''
                }`}
                aria-pressed={flowerFilter === opt.id}
                onClick={() => setFlowerFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {scans.length >= 2 && (
            <button
              type="button"
              className={`btn ${compareMode ? 'btn-primary' : 'btn-secondary'} history-compare-toggle`}
              aria-pressed={compareMode}
              onClick={handleToggleCompareMode}
            >
              <GitCompareIcon size={16} />
              <span>
                {compareMode ? t('history.compareExit') : t('history.compareToggle')}
              </span>
            </button>
          )}
        </div>

        {compareMode && (
          <div className="history-compare-bar" role="region" aria-label={t('history.compareToggle')}>
            <p className="history-compare-bar__hint">{t('history.comparePickHint')}</p>
            <button
              type="button"
              className="btn btn-primary history-compare-bar__btn"
              disabled={selectedIds.length !== 2}
              onClick={handleRunCompare}
            >
              <GitCompareIcon size={16} />
              <span>{t('history.compareSelectedBtn', selectedIds.length)}</span>
            </button>
          </div>
        )}

        {errorInfo && (
          <div className="history-error" role="alert">
            <AlertTriangleIcon size={18} />
            <span>{translateError(errorInfo)}</span>
          </div>
        )}

        {isLoading ? (
          <p className="history-loading">{t('history.loading')}</p>
        ) : scans.length === 0 ? (
          <section className="history-empty">
            <div className="history-empty__icon">
              <LeafIcon size={28} />
            </div>
            <h2>{t('history.emptyTitle')}</h2>
            <p>
              {flowerFilter === 'all'
                ? t('history.emptyBody')
                : t('history.emptyFilterBody')}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGoSelectFlower}
            >
              <span>{t('history.selectFlowerCta')}</span>
            </button>
          </section>
        ) : (
          <div className="history-grid">
            {scans.map((scan) => {
              const flowerKey = (scan.flower || '').trim().toLowerCase()
              const flowerDisplay = flowerKey
                ? t(`flowers.${flowerKey}.name`)
                : scan.flower
              const selectIdx = selectedIds.indexOf(scan.report_id)
              const isSelected = selectIdx !== -1
              const isConfirmingDelete = confirmDeleteId === scan.report_id
              const isDeleting = deletingId === scan.report_id

              let statusBadgeLabel = scan.severity
              let statusBadgeClass = 'scan-status--detected'
              if (scan.is_inconclusive) {
                statusBadgeLabel = t('history.needsLookBadge')
                statusBadgeClass = 'scan-status--inconclusive'
              } else if (scan.is_healthy) {
                statusBadgeLabel = t('history.healthyBadge')
                statusBadgeClass = 'scan-status--healthy'
              } else if (scan.visual_certainty === 'ambiguous') {
                statusBadgeLabel = t('history.verifySignsBadge')
                statusBadgeClass = 'scan-status--inconclusive'
              }

              return (
                <article
                  key={scan.report_id}
                  className={`scan-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="scan-card__media">
                    {scan.thumbnail_url ? (
                      <img
                        src={scan.thumbnail_url}
                        alt={t('uploadPanel.previewAlt', flowerDisplay)}
                        className="scan-card__img"
                        loading="lazy"
                      />
                    ) : (
                      <div className="scan-card__placeholder">
                        <ScanEyeIcon size={24} />
                      </div>
                    )}

                    <span className="scan-card__flower-pill">{flowerDisplay}</span>
                    {compareMode && (
                      <button
                        type="button"
                        className={`scan-card__pick-btn ${isSelected ? 'is-selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectForCompare(scan.report_id)}
                      >
                        <CheckDotIcon size={14} />
                        <span>
                          {isSelected
                            ? selectIdx === 0
                              ? t('history.selectedSlotA')
                              : t('history.selectedSlotB')
                            : t('history.selectForCompare')}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="scan-card__body">
                    <div className="scan-card__top-row">
                      <span className={`scan-status ${statusBadgeClass}`}>
                        {statusBadgeLabel}
                      </span>
                      <span className="scan-card__date">
                        {formatHistoryDate(scan.created_at, locale)}
                      </span>
                    </div>

                    <h2 className="scan-card__title">
                      {scan.is_inconclusive
                        ? t('history.needsLookBadge')
                        : scan.condition_name}
                    </h2>

                    {scan.observed_summary && (
                      <p className="scan-card__summary">{scan.observed_summary}</p>
                    )}

                    {!scan.is_inconclusive && (
                      <div className="scan-card__stats">
                        {scan.checklist_total > 0 && (
                          <span className="scan-stat-chip">
                            {t('history.checklistStatLabel')}:{' '}
                            <strong>
                              {scan.checklist_done}/{scan.checklist_total}
                            </strong>
                          </span>
                        )}
                        {scan.treatment_logs_count > 0 && (
                          <span className="scan-stat-chip">
                            {t('history.actionsStatLabel')}:{' '}
                            <strong>{scan.treatment_logs_count}</strong>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="scan-card__foot">
                    <button
                      type="button"
                      className="btn btn-primary scan-card__open-btn"
                      onClick={() => handleOpenReport(scan)}
                    >
                      {t('history.openReportBtn')}
                    </button>

                    {isConfirmingDelete ? (
                      <div className="scan-card__confirm-delete">
                        <span>{t('history.deleteConfirmPrompt')}</span>
                        <button
                          type="button"
                          className="scan-card__del-confirm"
                          disabled={isDeleting}
                          onClick={() => handleConfirmDelete(scan.report_id)}
                        >
                          {t('history.deleteConfirmBtn')}
                        </button>
                        <button
                          type="button"
                          className="scan-card__del-cancel"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          {t('history.deleteCancelBtn')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="scan-card__del-btn"
                        aria-label={t('history.deleteBtn')}
                        onClick={() => setConfirmDeleteId(scan.report_id)}
                      >
                        <TrashIcon size={15} />
                        <span>{t('history.deleteBtn')}</span>
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      {isCompareOpen && (
        <CompareScansModal
          comparison={comparisonData}
          isLoading={isComparing}
          errorMessage={compareError}
          onClose={() => setIsCompareOpen(false)}
        />
      )}
    </main>
  )
}
