import { Link, useParams } from 'react-router-dom'
import { ArrowLeftIcon, CheckDotIcon } from '../components/Icons'
import { useLanguage } from '../context/useLanguage'
import { getFlowerById, PLANNED_SERVICES } from '../data/flowers'
import './ServicePlaceholderPage.css'

export default function ServicePlaceholderPage({ serviceId }) {
  const { flowerId } = useParams()
  const { dict, t } = useLanguage()
  const flower = getFlowerById(flowerId)
  const service = PLANNED_SERVICES.find((item) => item.id === serviceId)

  if (!flower || !service) {
    return (
      <main className="placeholder-page">
        <div className="container">
          <div className="placeholder-card">
            <h1 className="section-heading">
              {t('monitoringPage.unavailableTitle')}
            </h1>
            <Link to="/" className="btn btn-primary placeholder-card__cta">
              <ArrowLeftIcon size={17} />
              <span>{t('monitoringPage.returnHome')}</span>
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const flowerName = t(`flowers.${flower.id}.name`)
  const serviceCopy = dict.servicesPage?.services?.[service.id] || {}
  const title = serviceCopy.title || service.title
  const summary = serviceCopy.summary || service.summary
  const capabilities = serviceCopy.capabilities || service.capabilities || []

  return (
    <main className="placeholder-page">
      <div className="container">
        <div className="placeholder-page__nav">
          <Link to={`/flower/${flower.id}`} className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>{t('monitoringPage.backToServices', flowerName)}</span>
          </Link>
        </div>

        <section className="placeholder-card">
          <span className="section-eyebrow">
            {t('monitoringPage.upcomingEyebrow', flowerName)}
          </span>
          <h1 className="section-heading">{title}</h1>
          <p className="section-subtitle">{summary}</p>

          <div className="placeholder-card__scope">
            <h2>{t('monitoringPage.plannedHeading')}</h2>
            <ul>
              {capabilities.map((capability) => (
                <li key={capability}>
                  <CheckDotIcon size={16} />
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="placeholder-card__actions">
            <Link to={`/flower/${flower.id}`} className="btn btn-primary">
              <ArrowLeftIcon size={17} />
              <span>{t('monitoringPage.backToOptions', flowerName)}</span>
            </Link>
            <Link to="/" className="btn btn-secondary">
              {t('monitoringPage.returnLanding')}
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
