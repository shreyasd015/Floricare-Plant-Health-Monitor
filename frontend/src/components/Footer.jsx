import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FloriCareMark } from './Icons'
import './Footer.css'

const FOOTER_LINKS = [
  { label: 'Home', targetId: 'home' },
  { label: 'About', targetId: 'about' },
  { label: 'Features', targetId: 'choose-flower' },
  { label: 'Contact', targetId: 'contact' },
]

export default function Footer() {
  const location = useLocation()
  const navigate = useNavigate()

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
              Flori<span>Care</span>
            </span>
          </Link>
          <p className="footer__desc">
            AI-based plant health monitoring and disease detection platform
            purpose-built for Rose and Gerbera cultivation.
          </p>
        </div>

        <div className="footer__nav-cols">
          <div className="footer__col">
            <h3 className="footer__col-title">Navigation</h3>
            <ul className="footer__list">
              {FOOTER_LINKS.map((item) => (
                <li key={item.targetId}>
                  <button
                    type="button"
                    className="footer__link"
                    onClick={() => handleLinkClick(item.targetId)}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer__col">
            <h3 className="footer__col-title">Cultivation Modules</h3>
            <ul className="footer__list">
              <li>
                <Link to="/flower/rose" className="footer__link">
                  Rose Monitoring
                </Link>
              </li>
              <li>
                <Link to="/flower/gerbera" className="footer__link">
                  Gerbera Monitoring
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="container footer__bottom">
        <p>© {new Date().getFullYear()} FloriCare. All rights reserved.</p>
        <p className="footer__tagline">
          AI-Based Plant Health Monitoring Platform
        </p>
      </div>
    </footer>
  )
}
