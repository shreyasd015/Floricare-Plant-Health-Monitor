import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import { LanguageProvider } from './context/LanguageContext'
import DiseaseDetectionPage from './pages/DiseaseDetectionPage'
import HistoryPage from './pages/HistoryPage'
import LandingPage from './pages/LandingPage'
import ServicePlaceholderPage from './pages/ServicePlaceholderPage'
import ServiceSelectionPage from './pages/ServiceSelectionPage'

function ScrollToTopOnRouteChange() {
  const { pathname, state } = useLocation()

  useEffect(() => {
    if (!state?.scrollTo) {
      window.scrollTo(0, 0)
    }
  }, [pathname, state])

  return null
}

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <ScrollToTopOnRouteChange />
        <Navbar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/flower/:flowerId" element={<ServiceSelectionPage />} />
          <Route
            path="/flower/:flowerId/monitoring"
            element={<ServicePlaceholderPage serviceId="monitoring" />}
          />
          <Route
            path="/flower/:flowerId/disease-detection"
            element={<DiseaseDetectionPage />}
          />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
        <Footer />
      </BrowserRouter>
    </LanguageProvider>
  )
}
