import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import ContactSection from '../components/ContactSection'
import FlowerSelection from '../components/FlowerSelection'
import HeroSection from '../components/HeroSection'
import WhyFloriCare from '../components/WhyFloriCare'

export default function LandingPage() {
  const location = useLocation()

  useEffect(() => {
    const targetId = location.state?.scrollTo
    if (!targetId) return

    if (targetId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const el = document.getElementById(targetId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.state])

  return (
    <main>
      <HeroSection />
      <FlowerSelection />
      <WhyFloriCare />
      <ContactSection />
    </main>
  )
}
