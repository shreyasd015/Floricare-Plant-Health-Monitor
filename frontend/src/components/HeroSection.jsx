import heroBotanicalImg from '../assets/hero-botanical.jpg'
import { ArrowRightIcon, CheckDotIcon } from './Icons'
import './HeroSection.css'

export default function HeroSection() {
  const scrollToSection = (id) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <section id="home" className="hero">
      <div className="hero__backdrop" aria-hidden="true" />
      <div className="container hero__grid">
        <div className="hero__content animate-fade-up">
          <div className="hero__pill">
            <span className="hero__pill-dot" aria-hidden="true" />
            <span>Precision Floriculture Intelligence</span>
          </div>

          <h1 className="hero__title">Grow Healthier. Bloom Better.</h1>

          <p className="hero__subtitle">
            Experience smarter flower cultivation with AI-powered disease
            detection, intelligent plant monitoring and actionable care
            recommendations.
          </p>

          <div className="hero__cta-group">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => scrollToSection('choose-flower')}
            >
              <span>Explore Plant Care</span>
              <ArrowRightIcon size={17} />
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => scrollToSection('about')}
            >
              Discover FloriCare
            </button>
          </div>

          <ul className="hero__highlights" aria-label="Platform highlights">
            <li>
              <CheckDotIcon />
              <span>Dedicated to Rose &amp; Gerbera</span>
            </li>
            <li>
              <CheckDotIcon />
              <span>Computer-Vision Diagnostics</span>
            </li>
            <li>
              <CheckDotIcon />
              <span>Continuous Greenhouse Telemetry</span>
            </li>
          </ul>
        </div>

        <div className="hero__visual animate-fade-up animate-delay-2">
          <div className="hero__frame">
            <img
              src={heroBotanicalImg}
              alt="Healthy Rose and Gerbera flowers cultivated in a sunlit botanical greenhouse"
              className="hero__image"
              fetchPriority="high"
              decoding="async"
            />
            <div className="hero__caption-card">
              <div className="hero__caption-metric">
                <span className="hero__caption-label">Active Crops</span>
                <strong className="hero__caption-value">Rose &amp; Gerbera</strong>
              </div>
              <div className="hero__caption-divider" aria-hidden="true" />
              <div className="hero__caption-metric">
                <span className="hero__caption-label">Monitoring Focus</span>
                <strong className="hero__caption-value">Leaf &amp; Climate AI</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
