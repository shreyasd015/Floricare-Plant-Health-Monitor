import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../../context/useLanguage'
import { isPlaceholderScientificName } from '../../data/careChecklist'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { resolvePathologyTone } from '../../utils/pathologyHelpers'
import { ArrowRightIcon, CloseIcon } from '../Icons'
import { PathologyCategoryIcon } from './PathologyPreviewModal'
import './ReferenceLibraryModal.css'

export default function ReferenceLibraryModal({
  isOpen,
  isPaused = false,
  flowerName,
  diseaseCount,
  diseases,
  onSelectCondition,
  onClose,
}) {
  const { t } = useLanguage()
  const titleId = useId()

  useBodyScrollLock(isOpen)

  useEffect(() => {
    if (!isOpen || isPaused) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, isPaused, onClose])

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="ref-modal-backdrop screen-only"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className="ref-modal">
        <header className="ref-modal__header">
          <div className="ref-modal__head-copy">
            <div className="ref-modal__title-row">
              <h2 id={titleId}>{t('detectionPage.catalogHeading', flowerName)}</h2>
              <span className="ref-modal__count">
                {t('detectionPage.catalogCountBadge', diseaseCount)}
              </span>
            </div>
            <p>{t('detectionPage.catalogSubtitle')}</p>
          </div>

          <button
            type="button"
            className="ref-modal__close"
            aria-label={t('detectionPage.refModalCloseAria')}
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="ref-modal__body">
          <ul className="ref-modal__list">
            {diseases.map((item) => {
              const tone = resolvePathologyTone(item)
              const isHealthy = Boolean(item.is_healthy || tone === 'healthy')
              const partTags =
                !isHealthy && Array.isArray(item.affected_part_tags)
                  ? item.affected_part_tags
                      .map((tagKey) => ({
                        key: tagKey,
                        label: t(`detectionPage.partTags.${tagKey}`),
                      }))
                      .filter((tag) => Boolean(tag.label))
                      .slice(0, 3)
                  : []

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`ref-modal__row ${
                      isHealthy ? 'ref-modal__row--healthy' : ''
                    }`}
                    onClick={() => onSelectCondition(item.id)}
                  >
                    <span
                      className={`pathology-icon-tile pathology-icon-tile--${tone}`}
                    >
                      <PathologyCategoryIcon tone={tone} size={18} />
                    </span>

                    <div className="ref-modal__row-main">
                      <div className="ref-modal__row-top">
                        <h3>{item.name}</h3>
                        <span
                          className={`pathology-cat-badge pathology-cat-badge--${tone}`}
                        >
                          {item.category}
                        </span>
                      </div>

                      {isHealthy ||
                      isPlaceholderScientificName(item.scientific_name) ? (
                        <p className="ref-modal__healthy-sub">
                          {t('detectionPage.healthyCardSubtitle')}
                        </p>
                      ) : (
                        item.scientific_name && (
                          <p className="ref-modal__sci">{item.scientific_name}</p>
                        )
                      )}

                      <div className="ref-modal__row-bottom">
                        {partTags.length > 0 && (
                          <div className="ref-modal__chips">
                            {partTags.map((tag) => (
                              <span key={tag.key} className="ref-modal__chip">
                                {tag.label}
                              </span>
                            ))}
                          </div>
                        )}

                        <span className="ref-modal__view-signs">
                          <span>{t('detectionPage.viewSignsHint')}</span>
                          <ArrowRightIcon size={13} />
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  )
}
