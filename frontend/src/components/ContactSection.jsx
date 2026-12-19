import { ArrowRightIcon } from './Icons'
import './ContactSection.css'

export default function ContactSection() {
  const scrollToFlowers = () => {
    const el = document.getElementById('choose-flower')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <section id="contact" className="contact-section">
      <div className="container">
        <div className="contact-banner">
          <div className="contact-banner__copy">
            <span className="contact-banner__eyebrow">Get Started</span>
            <h2 className="contact-banner__title">
              Ready to elevate Rose and Gerbera health?
            </h2>
            <p className="contact-banner__desc">
              Begin by choosing your crop module or reach out to the FloriCare
              team for greenhouse deployment and research collaborations.
            </p>
          </div>

          <div className="contact-banner__actions">
            <button
              type="button"
              className="btn contact-banner__primary"
              onClick={scrollToFlowers}
            >
              <span>Choose Your Flower</span>
              <ArrowRightIcon size={17} />
            </button>
            <a
              href="mailto:contact@floricare.ai"
              className="btn contact-banner__secondary"
            >
              contact@floricare.ai
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
