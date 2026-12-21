import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useLanguage } from '../context/useLanguage'
import { CloseIcon, FloriCareMark, MenuIcon } from './Icons'
import './Navbar.css'

const NAV_ITEMS = [
  { key: 'home', targetId: 'home' },
  { key: 'about', targetId: 'about' },
  { key: 'features', targetId: 'choose-flower' },
  { key: 'history', routePath: '/history' },
  { key: 'contact', targetId: 'contact' },
]

export default function Navbar() {
  const [menuOpenPath, setMenuOpenPath] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { language, setLanguage, languages, t } = useLanguage()

  const menuOpen = menuOpenPath === location.pathname

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleNavClick = (itemOrTarget) => {
    setMenuOpenPath(null)

    if (typeof itemOrTarget === 'object' && itemOrTarget?.routePath) {
      navigate(itemOrTarget.routePath)
      return
    }

    const targetId =
      typeof itemOrTarget === 'string' ? itemOrTarget : itemOrTarget?.targetId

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
    <header className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
      <div className="container navbar__inner">
        <button
          type="button"
          className="navbar__brand"
          onClick={() => handleNavClick('home')}
          aria-label={t('nav.homeAria')}
        >
          <FloriCareMark size={34} />
          <span className="navbar__wordmark">
            {t('nav.brandFirst')}
            <span>{t('nav.brandSecond')}</span>
          </span>
        </button>

        <nav className="navbar__links" aria-label={t('nav.primaryNavAria')}>
          {NAV_ITEMS.map((item) => {
            const isRouteActive =
              Boolean(item.routePath) && location.pathname === item.routePath
            return (
              <button
                key={item.key}
                type="button"
                className={`navbar__link ${isRouteActive ? 'is-active' : ''}`}
                onClick={() => handleNavClick(item)}
              >
                {t(`nav.${item.key}`)}
              </button>
            )
          })}
        </nav>

        <div className="navbar__actions">
          <div
            className="navbar__lang-group"
            role="group"
            aria-label={t('nav.languageAria')}
          >
            {languages.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`navbar__lang-pill ${
                  language === lang.code ? 'is-active' : ''
                }`}
                aria-pressed={language === lang.code}
                onClick={() => setLanguage(lang.code)}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary navbar__cta"
            onClick={() => handleNavClick('choose-flower')}
          >
            {t('nav.selectFlower')}
          </button>

          <button
            type="button"
            className="navbar__toggle"
            aria-expanded={menuOpen}
            aria-label={
              menuOpen ? t('nav.closeMenuAria') : t('nav.openMenuAria')
            }
            onClick={() =>
              setMenuOpenPath((prev) =>
                prev === location.pathname ? null : location.pathname,
              )
            }
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          className="navbar__mobile"
          role="dialog"
          aria-label={t('nav.mobileNavAria')}
        >
          <div className="container navbar__mobile-inner">
            <div
              className="navbar__mobile-langs"
              role="group"
              aria-label={t('nav.languageAria')}
            >
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`navbar__lang-pill ${
                    language === lang.code ? 'is-active' : ''
                  }`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            {NAV_ITEMS.map((item) => {
              const isRouteActive =
                Boolean(item.routePath) && location.pathname === item.routePath
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`navbar__mobile-link ${isRouteActive ? 'is-active' : ''}`}
                  onClick={() => handleNavClick(item)}
                >
                  {t(`nav.${item.key}`)}
                </button>
              )
            })}
            <button
              type="button"
              className="btn btn-primary navbar__mobile-cta"
              onClick={() => handleNavClick('choose-flower')}
            >
              {t('nav.exploreCare')}
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
