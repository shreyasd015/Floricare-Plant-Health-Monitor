import { useLanguage } from '../context/useLanguage'
import { ScanEyeIcon, SensorPulseIcon, TreatmentLeafIcon } from './Icons'
import './WhyFloriCare.css'

const BENEFIT_ICONS = {
  'disease-detection': ScanEyeIcon,
  'real-time-monitoring': SensorPulseIcon,
  'treatment-recommendations': TreatmentLeafIcon,
}

export default function WhyFloriCare() {
  const { dict, t } = useLanguage()
  const benefits = dict.whySection?.items || []

  return (
    <section id="about" className="why-section">
      <div className="container">
        <header className="why-section__header">
          <span className="section-eyebrow">{t('whySection.eyebrow')}</span>
          <h2 className="section-heading">{t('whySection.title')}</h2>
          <p className="section-subtitle">{t('whySection.subtitle')}</p>
        </header>

        <div className="why-grid">
          {benefits.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.id] || ScanEyeIcon
            return (
              <article key={benefit.id} className="why-card">
                <div className="why-card__icon-wrap">
                  <Icon size={24} />
                </div>
                <h3 className="why-card__title">{benefit.title}</h3>
                <p className="why-card__desc">{benefit.description}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
