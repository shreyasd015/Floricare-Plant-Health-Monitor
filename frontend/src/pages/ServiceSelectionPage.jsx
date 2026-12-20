import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckDotIcon,
  ScanEyeIcon,
  SensorPulseIcon,
} from '../components/Icons'
import { useLanguage } from '../context/useLanguage'
import { getFlowerById, PLANNED_SERVICES } from '../data/flowers'
import './ServiceSelectionPage.css'

const SERVICE_ICONS = {
  monitoring: SensorPulseIcon,
  'disease-detection': ScanEyeIcon,
}

export default function ServiceSelectionPage() {
  const { flowerId } = useParams()
  const navigate = useNavigate()
  const { dict, t } = useLanguage()
  const flower = getFlowerById(flowerId)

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

  const flowerName = t(`flowers.${flower.id}.name`)
  const scientificName = t(`flowers.${flower.id}.scientificName`)
  const overview = t(`flowers.${flower.id}.overview`)
  const imageAlt = t(`flowers.${flower.id}.imageAlt`)
  const detectionServiceTitle = t('servicesPage.services.disease-detection.title')
  const monitoringServiceTitle = t('servicesPage.services.monitoring.title')

  return (
    <main className="service-page">
      <div className="container">
        <div className="service-page__breadcrumb">
          <Link to="/" className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>{t('servicesPage.backToSelection')}</span>
          </Link>
        </div>

        <section className="service-hero">
          <div className="service-hero__copy">
            <span className="section-eyebrow">{scientificName}</span>
            <h1 className="section-heading">
              {t('servicesPage.careHeading', flowerName)}
            </h1>
            <p className="section-subtitle">{overview}</p>
            <p className="service-hero__note">
              {t('servicesPage.chooseNoteBefore')}
              <strong>{detectionServiceTitle}</strong>
              {t('servicesPage.chooseNoteMiddle')}
              <strong>{monitoringServiceTitle}</strong>
              {t('servicesPage.chooseNoteAfter')}
            </p>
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
            {PLANNED_SERVICES.map((service) => {
              const Icon = SERVICE_ICONS[service.id]
              const serviceCopy = dict.servicesPage?.services?.[service.id] || {}
              const title = serviceCopy.title || service.title
              const statusLabel = serviceCopy.statusLabel || service.statusLabel
              const summary = serviceCopy.summary || service.summary
              const capabilities =
                serviceCopy.capabilities || service.capabilities || []

              return (
                <article
                  key={service.id}
                  className="service-option-card"
                  onClick={() =>
                    navigate(`/flower/${flower.id}/${service.slug}`)
                  }
                >
                  <div className="service-option-card__head">
                    <div className="service-option-card__icon">
                      <Icon size={24} />
                    </div>
                    <span className="service-option-card__badge">
                      {statusLabel}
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
                        service.isAvailable ? 'btn-primary' : 'btn-secondary'
                      } service-option-card__btn`}
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/flower/${flower.id}/${service.slug}`)
                      }}
                    >
                      <span>{t('servicesPage.openServiceBtn', title)}</span>
                      <ArrowRightIcon size={17} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </div>
    </main>
  )
}
