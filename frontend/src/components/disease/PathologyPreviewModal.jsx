import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../../context/useLanguage'
import { isPlaceholderScientificName } from '../../data/careChecklist'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { resolvePathologyTone } from '../../utils/pathologyHelpers'
import {
  CloseIcon,
  DropletIcon,
  LeafIcon,
  MicrobeIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TargetIcon,
} from '../Icons'
import './PathologyPreviewModal.css'

export function PathologyCategoryIcon({ tone, size = 18 }) {
  switch (tone) {
    case 'healthy':
      return <ShieldCheckIcon size={size} />
    case 'oomycete':
      return <DropletIcon size={size} />
    case 'bacterial':
      return <ShieldAlertIcon size={size} />
    case 'viral':
      return <TargetIcon size={size} />
    default:
      return <MicrobeIcon size={size} />
  }
}

export default function PathologyPreviewModal({ item, onClose }) {
  const { t } = useLanguage()
  const titleId = useId()

  useBodyScrollLock(Boolean(item))

  useEffect(() => {
    if (!item) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [item, onClose])

  if (!item || typeof document === 'undefined') return null

  const tone = resolvePathologyTone(item)
  const isHealthy = Boolean(item.is_healthy || tone === 'healthy')
  const showScientificName =
    !isHealthy &&
    Boolean(item.scientific_name) &&
    !isPlaceholderScientificName(item.scientific_name)

  const symptoms = Array.isArray(item.symptoms)
    ? item.symptoms.filter((s) => typeof s === 'string' && s.trim())
    : []
  const rawAffectedParts =
    !isHealthy && Array.isArray(item.affected_parts)
      ? item.affected_parts.filter(
          (p) => typeof p === 'string' && p.trim() && !/^none\b/i.test(p.trim()),
        )
      : []
  const affectedParts =
    rawAffectedParts.length > 0
      ? rawAffectedParts
      : !isHealthy && Array.isArray(item.affected_part_tags)
        ? item.affected_part_tags
            .map((tagKey) => t(`detectionPage.partTags.${tagKey}`))
            .filter(Boolean)
        : []
  const spreadText = !isHealthy ? (item.spread_mechanism || '').trim() : ''
  const triggerText = (item.favourable_conditions || '').trim()

  return createPortal(
    <div
      className="pathology-modal-backdrop screen-only"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className={`pathology-modal pathology-modal--${tone}`}>
        <header className="pathology-modal__header">
          <div className="pathology-modal__head-main">
            <span className={`pathology-icon-tile pathology-icon-tile--${tone}`}>
              <PathologyCategoryIcon tone={tone} size={20} />
            </span>
            <div className="pathology-modal__titles">
              <div className="pathology-modal__badges">
                <span className={`pathology-cat-badge pathology-cat-badge--${tone}`}>
                  {item.category}
                </span>
                {!isHealthy && item.severity && (
                  <span className="pathology-severity-badge">
                    {t('detectionPage.pathologyModal.severityLabel')}: {item.severity}
                  </span>
                )}
              </div>
              <h2 id={titleId}>{item.name}</h2>
              {showScientificName ? (
                <p className="pathology-modal__sci">{item.scientific_name}</p>
              ) : isHealthy ? (
                <p className="pathology-modal__healthy-sub">
                  {t('detectionPage.healthyCardSubtitle')}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            className="pathology-modal__close"
            aria-label={t('detectionPage.pathologyModal.closeAria')}
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="pathology-modal__body">
          {item.description && (
            <section className="pathology-modal__section">
              <h3>{t('detectionPage.pathologyModal.summaryHeading')}</h3>
              <p className="pathology-modal__summary">{item.description}</p>
            </section>
          )}

          {symptoms.length > 0 && (
            <section className="pathology-modal__section">
              <h3>{t('detectionPage.pathologyModal.symptomsHeading')}</h3>
              <ul className="pathology-modal__list">
                {symptoms.map((sym) => (
                  <li key={sym}>{sym}</li>
                ))}
              </ul>
            </section>
          )}

          {affectedParts.length > 0 && (
            <section className="pathology-modal__section">
              <h3>{t('detectionPage.pathologyModal.affectedPartsHeading')}</h3>
              <ul className="pathology-modal__parts">
                {affectedParts.map((part) => (
                  <li key={part} className="pathology-modal__part-chip">
                    <LeafIcon size={13} />
                    <span>{part}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(spreadText || triggerText) && (
            <section className="pathology-modal__section pathology-modal__notes">
              <h3>{t('detectionPage.pathologyModal.spreadTriggerHeading')}</h3>
              <div className="pathology-modal__note-grid">
                {spreadText && (
                  <div className="pathology-modal__note-card">
                    <strong>{t('detectionPage.pathologyModal.spreadLabel')}</strong>
                    <p>{spreadText}</p>
                  </div>
                )}
                {triggerText && (
                  <div className="pathology-modal__note-card">
                    <strong>{t('detectionPage.pathologyModal.triggerLabel')}</strong>
                    <p>{triggerText}</p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
