import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useLanguage } from '../context/useLanguage'
import { FloriCareMark } from './Icons'
import './Footer.css'

const FOOTER_LINKS = [
  { key: 'home', targetId: 'home' },
  { key: 'about', targetId: 'about' },
  { key: 'features', targetId: 'choose-flower' },
  { key: 'history', routePath: '/history' },
  { key: 'contact', targetId: 'contact' },
]

export default function Footer() {
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useLanguage()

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

  return (
    <footer className="footer">
      <div className="container footer__inner">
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

        <div className="footer__nav-cols">
          <div className="footer__col">
            <h3 className="footer__col-title">{t('footer.navHeading')}</h3>
            <ul className="footer__list">
              {FOOTER_LINKS.map((item) => (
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
                <Link to="/flower/rose" className="footer__link">
                  {t('footer.roseMonitoring')}
                </Link>
              </li>
              <li>
                <Link to="/flower/gerbera" className="footer__link">
                  {t('footer.gerberaMonitoring')}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="container footer__bottom">
        <p>{t('footer.copyright', new Date().getFullYear())}</p>
        <p className="footer__tagline">{t('footer.tagline')}</p>
      </div>
    </footer>
  )
}
