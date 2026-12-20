import heroBotanicalImg from '../assets/hero-botanical.jpg'
import { useLanguage } from '../context/useLanguage'
import { ArrowRightIcon, CheckDotIcon } from './Icons'
import './HeroSection.css'

export default function HeroSection() {
  const { dict, t } = useLanguage()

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
            <span>{t('hero.pill')}</span>
          </div>

          <h1 className="hero__title">{t('hero.title')}</h1>

          <p className="hero__subtitle">{t('hero.subtitle')}</p>

          <div className="hero__cta-group">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => scrollToSection('choose-flower')}
            >
              <span>{t('hero.ctaPrimary')}</span>
              <ArrowRightIcon size={17} />
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => scrollToSection('about')}
            >
              {t('hero.ctaSecondary')}
            </button>
          </div>

          <ul className="hero__highlights" aria-label={t('hero.highlightsAria')}>
            {(dict.hero?.highlights || []).map((item) => (
              <li key={item}>
                <CheckDotIcon />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="hero__visual animate-fade-up animate-delay-2">
          <div className="hero__frame">
            <img
              src={heroBotanicalImg}
              alt={t('hero.imageAlt')}
              className="hero__image"
              fetchPriority="high"
              decoding="async"
            />
            <div className="hero__caption-card">
              <div className="hero__caption-metric">
                <span className="hero__caption-label">
                  {t('hero.activeCropsLabel')}
                </span>
                <strong className="hero__caption-value">
                  {t('hero.activeCropsValue')}
                </strong>
              </div>
              <div className="hero__caption-divider" aria-hidden="true" />
              <div className="hero__caption-metric">
                <span className="hero__caption-label">
                  {t('hero.monitoringFocusLabel')}
                </span>
                <strong className="hero__caption-value">
                  {t('hero.monitoringFocusValue')}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
