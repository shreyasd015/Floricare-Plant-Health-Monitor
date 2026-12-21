import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useLanguage } from '../context/useLanguage'
import {
  ArrowUpIcon,
  ExternalLinkIcon,
  FloriCareMark,
  PhoneIcon,
} from './Icons'
import './Footer.css'

const FOOTER_NAV_LINKS = [
  { key: 'home', targetId: 'home' },
  { key: 'about', targetId: 'about' },
  { key: 'features', targetId: 'choose-flower' },
  { key: 'history', routePath: '/history' },
  { key: 'contact', targetId: 'contact' },
]

export default function Footer() {
  const location = useLocation()
  const navigate = useNavigate()
  const { dict, t } = useLanguage()

  const handleLinkClick = (targetId) => {
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: targetId } })
      return
    }

    if (targetId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const section = document.getElementById(targetId)
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const portalLinks = dict.footer?.portalLinks || []

  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand-col">
          <Link to="/" className="footer__brand">
            <FloriCareMark size={32} />
            <span className="footer__wordmark">
              {t('nav.brandFirst')}
              <span>{t('nav.brandSecond')}</span>
            </span>
          </Link>
          <p className="footer__desc">{t('footer.description')}</p>
        </div>

        <div className="footer__col">
          <h3 className="footer__col-title">{t('footer.navHeading')}</h3>
          <ul className="footer__list">
            {FOOTER_NAV_LINKS.map((item) => (
              <li key={item.key}>
                {item.routePath ? (
                  <Link to={item.routePath} className="footer__link">
                    {t(`nav.${item.key}`)}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="footer__link"
                    onClick={() => handleLinkClick(item.targetId)}
                  >
                    {t(`nav.${item.key}`)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="footer__col">
          <h3 className="footer__col-title">{t('footer.modulesHeading')}</h3>
          <ul className="footer__list">
            <li>
              <button
                type="button"
                className="footer__link"
                onClick={() => handleLinkClick('choose-flower')}
              >
                {t('nav.selectFlower')}
              </button>
            </li>
            <li>
              <Link to="/flower/rose" className="footer__link">
                {t('footer.roseDiagnostics')}
              </Link>
            </li>
            <li>
              <Link to="/flower/gerbera" className="footer__link">
                {t('footer.gerberaDiagnostics')}
              </Link>
            </li>
            <li>
              <Link to="/flower/rose/disease-detection" className="footer__link">
                {t('footer.roseDetection')}
              </Link>
            </li>
            <li>
              <Link
                to="/flower/gerbera/disease-detection"
                className="footer__link"
              >
                {t('footer.gerberaDetection')}
              </Link>
            </li>
          </ul>
        </div>

        <div className="footer__col">
          <h3 className="footer__col-title">{t('footer.helpHeading')}</h3>
          <div className="footer__help-stack">
            <a href="tel:18001801551" className="footer__kcc-link">
              <span className="footer__kcc-icon" aria-hidden="true">
                <PhoneIcon size={15} />
              </span>
              <span className="footer__kcc-copy">
                <span className="footer__kcc-label">{t('footer.kccLabel')}</span>
                <strong className="footer__kcc-num">
                  {t('footer.kccNumber')}
                </strong>
              </span>
            </a>

            <div className="footer__portals">
              <span className="footer__portals-label">
                {t('footer.portalsLabel')}
              </span>
              <ul className="footer__portal-list">
                {portalLinks.map((portal) => (
                  <li key={portal.id}>
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer__portal-link"
                    >
                      <span>{portal.label}</span>
                      <ExternalLinkIcon size={12} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="container footer__bottom">
        <div className="footer__bottom-meta">
          <p className="footer__copyright">
            {t('footer.copyright', new Date().getFullYear())}
          </p>
          <p className="footer__tagline">{t('footer.tagline')}</p>
        </div>

        <button
          type="button"
          className="footer__back-top screen-only"
          onClick={handleBackToTop}
        >
          <span>{t('footer.backToTop')}</span>
          <ArrowUpIcon size={14} />
        </button>
      </div>
    </footer>
  )
}
