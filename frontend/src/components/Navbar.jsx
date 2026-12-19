import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CloseIcon, FloriCareMark, MenuIcon } from './Icons'
import './Navbar.css'

const NAV_ITEMS = [
  { label: 'Home', targetId: 'home' },
  { label: 'About', targetId: 'about' },
  { label: 'Features', targetId: 'choose-flower' },
  { label: 'Contact', targetId: 'contact' },
]

export default function Navbar() {
  const [menuOpenPath, setMenuOpenPath] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const menuOpen = menuOpenPath === location.pathname

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleNavClick = (targetId) => {
    setMenuOpenPath(null)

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
          aria-label="FloriCare Home"
        >
          <FloriCareMark size={34} />
          <span className="navbar__wordmark">
            Flori<span>Care</span>
          </span>
        </button>

        <nav className="navbar__links" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.targetId}
              type="button"
              className="navbar__link"
              onClick={() => handleNavClick(item.targetId)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="navbar__actions">
          <button
            type="button"
            className="btn btn-primary navbar__cta"
            onClick={() => handleNavClick('choose-flower')}
          >
            Select Flower
          </button>

          <button
            type="button"
            className="navbar__toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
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
        <div className="navbar__mobile" role="dialog" aria-label="Mobile Navigation">
          <div className="container navbar__mobile-inner">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.targetId}
                type="button"
                className="navbar__mobile-link"
                onClick={() => handleNavClick(item.targetId)}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-primary navbar__mobile-cta"
              onClick={() => handleNavClick('choose-flower')}
            >
              Explore Plant Care
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
