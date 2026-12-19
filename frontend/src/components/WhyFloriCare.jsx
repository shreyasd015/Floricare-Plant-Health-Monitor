import { ScanEyeIcon, SensorPulseIcon, TreatmentLeafIcon } from './Icons'
import './WhyFloriCare.css'

const BENEFITS = [
  {
    id: 'disease-detection',
    icon: ScanEyeIcon,
    title: 'AI-Powered Disease Detection',
    description:
      'Spot early foliar and petal stress across Rose and Gerbera crops through high-precision visual analysis before symptoms spread.',
  },
  {
    id: 'real-time-monitoring',
    icon: SensorPulseIcon,
    title: 'Real-Time Plant Monitoring',
    description:
      'Track greenhouse temperature, humidity, and root-zone soil moisture continuously to keep growing conditions balanced.',
  },
  {
    id: 'treatment-recommendations',
    icon: TreatmentLeafIcon,
    title: 'Intelligent Treatment Recommendations',
    description:
      'Turn raw plant diagnostics into clear, crop-specific care steps and preventive cultivation guidance.',
  },
]

export default function WhyFloriCare() {
  return (
    <section id="about" className="why-section">
      <div className="container">
        <header className="why-section__header">
          <span className="section-eyebrow">Why FloriCare</span>
          <h2 className="section-heading">
            Built for precision flower cultivation
          </h2>
          <p className="section-subtitle">
            Combining botanical science with applied artificial intelligence to
            protect bloom quality and simplify daily greenhouse decisions.
          </p>
        </header>

        <div className="why-grid">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon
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
