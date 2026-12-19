import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckDotIcon,
  ScanEyeIcon,
  SensorPulseIcon,
} from '../components/Icons'
import { getFlowerById, PLANNED_SERVICES } from '../data/flowers'
import './ServiceSelectionPage.css'

const SERVICE_ICONS = {
  monitoring: SensorPulseIcon,
  'disease-detection': ScanEyeIcon,
}

export default function ServiceSelectionPage() {
  const { flowerId } = useParams()
  const navigate = useNavigate()
  const flower = getFlowerById(flowerId)

  if (!flower) {
    return (
      <main className="service-page">
        <div className="container service-page__not-found">
          <span className="section-eyebrow">Unknown Crop</span>
          <h1 className="section-heading">Flower module not found</h1>
          <p className="section-subtitle">
            FloriCare currently supports Rose and Gerbera cultivation modules.
          </p>
          <Link to="/" className="btn btn-primary service-page__back-btn">
            <ArrowLeftIcon size={17} />
            <span>Return to FloriCare Home</span>
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="service-page">
      <div className="container">
        <div className="service-page__breadcrumb">
          <Link to="/" className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>Back to Flower Selection</span>
          </Link>
        </div>

        <section className="service-hero">
          <div className="service-hero__copy">
            <span className="section-eyebrow">{flower.scientificName}</span>
            <h1 className="section-heading">
              {flower.name} Care &amp; Diagnostics
            </h1>
            <p className="section-subtitle">{flower.overview}</p>
            <p className="service-hero__note">
              Choose <strong>AI Disease Detection</strong> to upload a{' '}
              {flower.name.toLowerCase()} image for diagnosis, or preview the
              upcoming <strong>Live Plant Monitoring</strong> module.
            </p>
          </div>

          <div className="service-hero__thumb">
            <img
              src={flower.image}
              alt={flower.imageAlt}
              className="service-hero__img"
              decoding="async"
            />
          </div>
        </section>

        <section className="service-options" aria-label="Planned services">
          <div className="service-options__grid">
            {PLANNED_SERVICES.map((service) => {
              const Icon = SERVICE_ICONS[service.id]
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
                      {service.statusLabel}
                    </span>
                  </div>

                  <h2 className="service-option-card__title">
                    {service.title}
                  </h2>
                  <p className="service-option-card__summary">
                    {service.summary}
                  </p>

                  <ul className="service-option-card__list">
                    {service.capabilities.map((item) => (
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
                      <span>Open {service.title}</span>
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
