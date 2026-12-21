import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckDotIcon,
  ClockHistoryIcon,
  ScanEyeIcon,
  SensorPulseIcon,
} from '../components/Icons'
import { useLanguage } from '../context/useLanguage'
import { FLOWERS, getFlowerById, PLANNED_SERVICES } from '../data/flowers'
import { getLocaleForLanguage } from '../i18n'
import { fetchScanHistory } from '../services/diseaseApi'
import './ServiceSelectionPage.css'

const SERVICE_ICONS = {
  monitoring: SensorPulseIcon,
  'disease-detection': ScanEyeIcon,
}

const ORDERED_SERVICE_IDS = ['disease-detection', 'monitoring']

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

export default function ServiceSelectionPage() {
  const { flowerId } = useParams()
  const navigate = useNavigate()
  const { language, dict, t } = useLanguage()
  const flower = getFlowerById(flowerId)

  const [recentScans, setRecentScans] = useState([])

  useEffect(() => {
    if (!flower) return undefined
    let active = true

    fetchScanHistory({ flower: flower.id, limit: 3 })
      .then((data) => {
        if (!active) return
        setRecentScans(Array.isArray(data?.scans) ? data.scans.slice(0, 3) : [])
      })
      .catch(() => {
        if (!active) return
        setRecentScans([])
      })

    return () => {
      active = false
    }
  }, [flower])

  if (!flower) {
    return (
      <main className="service-page">
        <div className="container service-page__not-found">
          <span className="section-eyebrow">
            {t('servicesPage.unknownEyebrow')}
          </span>
          <h1 className="section-heading">{t('servicesPage.unknownTitle')}</h1>
          <p className="section-subtitle">{t('servicesPage.unknownSubtitle')}</p>
          <Link to="/" className="btn btn-primary service-page__back-btn">
            <ArrowLeftIcon size={17} />
            <span>{t('servicesPage.returnHome')}</span>
          </Link>
        </div>
      </main>
    )
  }

  const locale = getLocaleForLanguage(language)
  const flowerName = t(`flowers.${flower.id}.name`)
  const scientificName = t(`flowers.${flower.id}.scientificName`)
  const overview = t(`flowers.${flower.id}.overview`)
  const imageAlt = t(`flowers.${flower.id}.imageAlt`)
  const otherFlower = FLOWERS.find((item) => item.id !== flower.id)
  const otherFlowerName = otherFlower ? t(`flowers.${otherFlower.id}.name`) : ''

  const orderedServices = ORDERED_SERVICE_IDS.map((id) =>
    PLANNED_SERVICES.find((item) => item.id === id),
  ).filter(Boolean)

  return (
    <main className="service-page">
      <div className="container">
        <div className="service-page__topbar">
          <Link to="/" className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>{t('servicesPage.backToSelection')}</span>
          </Link>

          {otherFlower && (
            <Link
              to={`/flower/${otherFlower.id}`}
              className="service-page__switch-link"
            >
              <span>{t('servicesPage.switchToFlower', otherFlowerName)}</span>
              <ArrowRightIcon size={15} />
            </Link>
          )}
        </div>

        <section className="service-hero">
          <div className="service-hero__copy">
            <span className="section-eyebrow">{scientificName}</span>
            <h1 className="section-heading">
              {t('servicesPage.careHeading', flowerName)}
            </h1>
            <p className="section-subtitle">{overview}</p>
            <p className="service-hero__note">{t('servicesPage.heroTip')}</p>
          </div>

          <div className="service-hero__thumb">
            <img
              src={flower.image}
              alt={imageAlt}
              className="service-hero__img"
              decoding="async"
            />
          </div>
        </section>

        <section
          className="service-options"
          aria-label={t('servicesPage.plannedServicesAria')}
        >
          <div className="service-options__grid">
            {orderedServices.map((service) => {
              const Icon = SERVICE_ICONS[service.id]
              const serviceCopy = dict.servicesPage?.services?.[service.id] || {}
              const title = serviceCopy.title || service.title
              const statusLabel = serviceCopy.statusLabel || service.statusLabel
              const summary = serviceCopy.summary || service.summary
              const capabilities =
                serviceCopy.capabilities || service.capabilities || []
              const isPrimary = service.isAvailable
              const ctaLabel = isPrimary
                ? t('servicesPage.openServiceBtn', title)
                : t('servicesPage.previewMonitoringBtn')

              return (
                <article
                  key={service.id}
                  className={`service-option-card ${
                    isPrimary
                      ? 'service-option-card--primary'
                      : 'service-option-card--secondary'
                  }`}
                  onClick={() =>
                    navigate(`/flower/${flower.id}/${service.slug}`)
                  }
                >
                  <div className="service-option-card__head">
                    <div
                      className={`service-option-card__icon ${
                        isPrimary
                          ? 'service-option-card__icon--primary'
                          : 'service-option-card__icon--secondary'
                      }`}
                    >
                      <Icon size={24} />
                    </div>
                    <span
                      className={`service-option-card__badge ${
                        isPrimary
                          ? 'service-option-card__badge--active'
                          : 'service-option-card__badge--upcoming'
                      }`}
                    >
                      {isPrimary && (
                        <span
                          className="service-option-card__dot"
                          aria-hidden="true"
                        />
                      )}
                      <span>{statusLabel}</span>
                    </span>
                  </div>

                  <h2 className="service-option-card__title">{title}</h2>
                  <p className="service-option-card__summary">{summary}</p>

                  <ul className="service-option-card__list">
                    {capabilities.map((item) => (
                      <li key={item}>
                        <CheckDotIcon size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="service-option-card__footer">
                    <button
                      type="button"
                      className={`btn ${
                        isPrimary ? 'btn-primary' : 'btn-secondary'
                      } service-option-card__btn`}
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/flower/${flower.id}/${service.slug}`)
                      }}
                    >
                      <span>{ctaLabel}</span>
                      <ArrowRightIcon size={17} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {recentScans.length > 0 && (
          <section
            className="service-recent screen-only"
            aria-label={t('detectionPage.recentScansAria', flowerName)}
          >
            <div className="service-recent__label">
              <ClockHistoryIcon size={15} />
              <span>{t('detectionPage.recentScansLabel', flowerName)}</span>
            </div>

            <div className="service-recent__list">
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
                    className="service-recent__pill"
                  >
                    <span
                      className={`service-recent__dot service-recent__dot--${statusTone}`}
                      aria-hidden="true"
                    />
                    <span className="service-recent__cond">{conditionLabel}</span>
                    {scan.plant_label && (
                      <span className="service-recent__plant">
                        · {scan.plant_label}
                      </span>
                    )}
                    {shortDate && (
                      <span className="service-recent__date">· {shortDate}</span>
                    )}
                  </Link>
                )
              })}
            </div>

            <Link to="/history" className="service-recent__all">
              <span>{t('detectionPage.recentScansViewAll')}</span>
              <ArrowRightIcon size={13} />
            </Link>
          </section>
        )}
      </div>
    </main>
  )
}
