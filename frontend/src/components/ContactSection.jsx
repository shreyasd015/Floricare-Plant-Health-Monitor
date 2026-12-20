import { useLanguage } from '../context/useLanguage'
import { ArrowRightIcon } from './Icons'
import './ContactSection.css'

export default function ContactSection() {
  const { t } = useLanguage()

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
            <span className="contact-banner__eyebrow">
              {t('contactSection.eyebrow')}
            </span>
            <h2 className="contact-banner__title">
              {t('contactSection.title')}
            </h2>
            <p className="contact-banner__desc">
              {t('contactSection.description')}
            </p>
          </div>

          <div className="contact-banner__actions">
            <button
              type="button"
              className="btn contact-banner__primary"
              onClick={scrollToFlowers}
            >
              <span>{t('contactSection.cta')}</span>
              <ArrowRightIcon size={17} />
            </button>
            <a
              href="mailto:contact@floricare.ai"
              className="btn contact-banner__secondary"
            >
              {t('contactSection.emailCta')}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
