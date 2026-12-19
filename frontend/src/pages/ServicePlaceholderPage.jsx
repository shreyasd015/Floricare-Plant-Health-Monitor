import { Link, useParams } from 'react-router-dom'
import { ArrowLeftIcon, CheckDotIcon } from '../components/Icons'
import { getFlowerById, PLANNED_SERVICES } from '../data/flowers'
import './ServicePlaceholderPage.css'

export default function ServicePlaceholderPage({ serviceId }) {
  const { flowerId } = useParams()
  const flower = getFlowerById(flowerId)
  const service = PLANNED_SERVICES.find((item) => item.id === serviceId)

  if (!flower || !service) {
    return (
      <main className="placeholder-page">
        <div className="container">
          <div className="placeholder-card">
            <h1 className="section-heading">Module route unavailable</h1>
            <Link to="/" className="btn btn-primary placeholder-card__cta">
              <ArrowLeftIcon size={17} />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="placeholder-page">
      <div className="container">
        <div className="placeholder-page__nav">
          <Link to={`/flower/${flower.id}`} className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>Back to {flower.name} Services</span>
          </Link>
        </div>

        <section className="placeholder-card">
          <span className="section-eyebrow">
            {flower.name} · Upcoming Module
          </span>
          <h1 className="section-heading">{service.title}</h1>
          <p className="section-subtitle">{service.summary}</p>

          <div className="placeholder-card__scope">
            <h2>Planned Capabilities</h2>
            <ul>
              {service.capabilities.map((capability) => (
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
              <span>Back to {flower.name} Options</span>
            </Link>
            <Link to="/" className="btn btn-secondary">
              Return to Landing Page
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
