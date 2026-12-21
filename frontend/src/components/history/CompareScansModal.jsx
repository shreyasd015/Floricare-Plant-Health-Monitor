import { useEffect, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'
import { getLocaleForLanguage } from '../../i18n'
import {
  AlertTriangleIcon,
  CheckDotIcon,
  CloseIcon,
  ExpandIcon,
  GitCompareIcon,
  ScanEyeIcon,
} from '../Icons'
import './CompareScansModal.css'

function formatCompareDate(isoStr, locale) {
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

function resolveChangeTone(changeType) {
  switch (changeType) {
    case 'severity_lower':
    case 'now_healthy':
      return 'positive'
    case 'escalated':
    case 'new_issue':
      return 'alert'
    case 'needs_closer_look':
    case 'different_condition':
    case 'different_crop':
      return 'caution'
    default:
      return 'neutral'
  }
}

export default function CompareScansModal({
  comparison,
  isLoading,
  errorMessage,
  onClose,
}) {
  const { language, t } = useLanguage()
  const locale = getLocaleForLanguage(language)
  const [zoomedSrc, setZoomedSrc] = useState('')

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (zoomedSrc) {
          setZoomedSrc('')
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [zoomedSrc, onClose])

  const changeTone = resolveChangeTone(comparison?.change_type)
  const statusLabel =
    (comparison?.change_type &&
      t(`history.compare.statusLabels.${comparison.change_type}`)) ||
    comparison?.change_label ||
    ''

  const renderScanPane = (scan, roleLabel, clues, cluesHeading) => {
    if (!scan) return null
    const flowerKey = (scan.flower || '').trim().toLowerCase()
    const flowerDisplay = flowerKey ? t(`flowers.${flowerKey}.name`) : scan.flower

    return (
      <article className="compare-pane">
        <div className="compare-pane__role">{roleLabel}</div>

        <div className="compare-pane__top">
          {scan.thumbnail_url ? (
            <button
              type="button"
              className="compare-pane__thumb-btn"
              onClick={() => setZoomedSrc(scan.thumbnail_url)}
              aria-label={t('results.symptoms.zoomPhotoAria')}
            >
              <img
                src={scan.thumbnail_url}
                alt={t('uploadPanel.previewAlt', flowerDisplay)}
                className="compare-pane__thumb"
              />
              <span className="compare-pane__zoom" aria-hidden="true">
                <ExpandIcon size={11} />
              </span>
            </button>
          ) : (
            <div className="compare-pane__thumb-fallback">
              <ScanEyeIcon size={22} />
            </div>
          )}

          <div className="compare-pane__meta">
            <div className="compare-pane__badges">
              <span className="summary-badge summary-badge--crop">
                {flowerDisplay}
              </span>
              <span
                className={`summary-badge ${
                  scan.is_inconclusive
                    ? 'summary-badge--inconclusive'
                    : scan.is_healthy
                      ? 'summary-badge--healthy'
                      : 'summary-badge--detected'
                }`}
              >
                {scan.is_inconclusive
                  ? t('history.needsLookBadge')
                  : scan.is_healthy
                    ? t('history.healthyBadge')
                    : scan.severity}
              </span>
            </div>
            <h4>
              {scan.is_inconclusive
                ? t('history.needsLookBadge')
                : scan.condition_name}
            </h4>
            {scan.plant_label && (
              <p className="compare-pane__plant-label">{scan.plant_label}</p>
            )}
            <p className="compare-pane__date">
              {formatCompareDate(scan.created_at, locale)}
            </p>
            {!scan.is_inconclusive && scan.checklist_total > 0 && (
              <p className="compare-pane__stat">
                {t('history.checklistStatLabel')}:{' '}
                <strong>
                  {scan.checklist_done}/{scan.checklist_total}
                </strong>
              </p>
            )}
          </div>
        </div>

        <div className="compare-pane__clues">
          <h5>{cluesHeading}</h5>
          {clues?.length > 0 ? (
            <ul>
              {clues.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="compare-pane__empty">{t('history.compare.noCluesRecorded')}</p>
          )}
        </div>
      </article>
    )
  }

  return (
    <div
      className="compare-modal-backdrop screen-only"
      role="dialog"
      aria-modal="true"
      aria-label={t('history.compare.modalTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="compare-modal">
        <header className="compare-modal__header">
          <div className="compare-modal__title">
            <GitCompareIcon size={19} />
            <h2>{t('history.compare.modalTitle')}</h2>
          </div>
          <button
            type="button"
            className="compare-modal__close"
            aria-label={t('history.compare.closeAria')}
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="compare-modal__body">
          {isLoading && (
            <p className="compare-modal__loading">{t('history.compare.loading')}</p>
          )}

          {errorMessage && (
            <div className="compare-modal__warn" role="alert">
              <AlertTriangleIcon size={18} />
              <span>{errorMessage}</span>
            </div>
          )}

          {comparison && !isLoading && (
            <>
              <div className="compare-outcome-bar">
                <div className="compare-outcome-bar__gap">
                  <span>{t('history.compare.daysBetweenPrefix')}</span>{' '}
                  <strong>
                    {comparison.days_elapsed === 0 || comparison.days_elapsed === 0.0
                      ? t('history.compare.sameDayText')
                      : `${comparison.days_elapsed} ${t('history.compare.daysUnit')}`}
                  </strong>
                </div>
                <span className={`compare-outcome-pill compare-outcome-pill--${changeTone}`}>
                  {statusLabel}
                </span>
              </div>

              {!comparison.same_flower && (
                <div className="compare-modal__warn" role="note">
                  <AlertTriangleIcon size={18} />
                  <span>{t('history.compare.crossFlowerWarning')}</span>
                </div>
              )}

              {(comparison.from_scan?.is_inconclusive ||
                comparison.to_scan?.is_inconclusive) && (
                <div className="compare-modal__warn" role="note">
                  <AlertTriangleIcon size={18} />
                  <span>{t('history.compare.inconclusiveWarning')}</span>
                </div>
              )}

              <div className="compare-panes-grid">
                {renderScanPane(
                  comparison.from_scan,
                  t('history.compare.beforeLabel'),
                  comparison.clues_before,
                  t('history.compare.cluesBeforeHeading'),
                )}
                {renderScanPane(
                  comparison.to_scan,
                  t('history.compare.afterLabel'),
                  comparison.clues_after,
                  t('history.compare.cluesAfterHeading'),
                )}
              </div>

              <section className="compare-actions-box">
                <h3>{t('history.compare.actionsSummaryTitle')}</h3>
                <div className="compare-actions-stats">
                  <span>
                    <CheckDotIcon size={15} />
                    <strong>{comparison.actions_between?.treatment_logs_count ?? 0}</strong>{' '}
                    {t('history.compare.treatmentLogsStat')}
                  </span>
                  <span>
                    <CheckDotIcon size={15} />
                    <strong>{comparison.actions_between?.checklist_done_count ?? 0}</strong>{' '}
                    {t('history.compare.checklistStepsStat')}
                  </span>
                </div>

                {comparison.actions_between?.logged_actions?.length > 0 ? (
                  <ul className="compare-actions-list">
                    {comparison.actions_between.logged_actions.map((act) => (
                      <li key={act.id}>
                        <span className="compare-actions-list__date">
                          {act.performed_at}
                        </span>
                        <strong>{act.item_name}</strong>
                        {act.frac_group && (
                          <span className="compare-actions-list__frac">
                            {act.frac_group}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="compare-pane__empty">
                    {t('history.compare.noActionsRecorded')}
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {zoomedSrc && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomedSrc('')
          }}
        >
          <div className="photo-lightbox__frame">
            <button
              type="button"
              className="photo-lightbox__close"
              aria-label={t('history.compare.closeAria')}
              onClick={() => setZoomedSrc('')}
            >
              <CloseIcon size={18} />
            </button>
            <img src={zoomedSrc} alt="" className="photo-lightbox__img" />
          </div>
        </div>
      )}
    </div>
  )
}

