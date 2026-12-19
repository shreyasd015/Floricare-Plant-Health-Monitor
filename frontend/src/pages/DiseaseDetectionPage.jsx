import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DiseaseChatWidget from '../components/disease/DiseaseChatWidget'
import DiseaseResultsView from '../components/disease/DiseaseResultsView'
import ImageUploadPanel from '../components/disease/ImageUploadPanel'
import { ArrowLeftIcon } from '../components/Icons'
import { getFlowerById } from '../data/flowers'
import {
  fetchApiHealth,
  fetchDiseaseInfo,
  fetchSupportedDiseases,
  predictPlantDisease,
} from '../services/diseaseApi'
import './DiseaseDetectionPage.css'

function DiseaseDetectionContent({ flower }) {
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [predictionResult, setPredictionResult] = useState(null)
  const [errorInfo, setErrorInfo] = useState(null)

  const [modelStatus, setModelStatus] = useState(null)
  const [backendOnline, setBackendOnline] = useState(null)
  const [supportedDiseases, setSupportedDiseases] = useState([])
  const [demoDiseaseName, setDemoDiseaseName] = useState('')
  const [isLoadingDemo, setIsLoadingDemo] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  useEffect(() => {
    let active = true

    fetchApiHealth()
      .then((data) => {
        if (!active) return
        setBackendOnline(true)
        setModelStatus(data.model)
      })
      .catch(() => {
        if (!active) return
        setBackendOnline(false)
        setModelStatus(null)
      })

    fetchSupportedDiseases(flower.id)
      .then((data) => {
        if (!active) return
        const list = data.diseases || []
        setSupportedDiseases(list)
        if (list.length > 0) {
          setDemoDiseaseName(list[0].name)
        }
      })
      .catch(() => {
        if (!active) return
        setSupportedDiseases([])
      })

    return () => {
      active = false
    }
  }, [flower.id])

  const handleSelectFile = (file) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setErrorInfo(null)
    setPredictionResult(null)
  }

  const handleRemoveFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(null)
    setPreviewUrl('')
    setErrorInfo(null)
  }

  const handleAnalyzeAnother = () => {
    handleRemoveFile()
    setPredictionResult(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setErrorInfo({
        code: 'NO_IMAGE',
        message: 'Please upload a plant or leaf image before clicking Analyze.',
      })
      return
    }

    setIsAnalyzing(true)
    setErrorInfo(null)

    try {
      const response = await predictPlantDisease({
        file: selectedFile,
        flowerId: flower.id,
      })
      setPredictionResult(response)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setErrorInfo({
        code: err.code || 'PREDICTION_FAILED',
        image: err.payload?.image || null,
        message:
          err.message ||
          'Unable to complete analysis right now. Please try again.',
      })
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleOpenDemoPreview = async () => {
    if (!demoDiseaseName) return
    setIsLoadingDemo(true)
    setErrorInfo(null)
    try {
      const info = await fetchDiseaseInfo(demoDiseaseName, flower.id)
      setPredictionResult({
        ...info,
        confidence: null,
        is_demo_preview: true,
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setErrorInfo({
        code: err.code || 'DEMO_PREVIEW_FAILED',
        message:
          err.message || 'Unable to load the selected disease preview.',
      })
    } finally {
      setIsLoadingDemo(false)
    }
  }

  const showDiseaseChat = Boolean(
    predictionResult?.success &&
      !predictionResult?.is_demo_preview &&
      !predictionResult?.is_healthy &&
      modelStatus?.ready,
  )

  return (
    <main className="detection-page">
      <div className="container">
        <div className="detection-page__topbar">
          <Link to={`/flower/${flower.id}`} className="service-page__back-link">
            <ArrowLeftIcon size={16} />
            <span>Back to {flower.name} Dashboard</span>
          </Link>

          <div
            className={`backend-status ${
              backendOnline === false
                ? 'backend-status--offline'
                : modelStatus?.ready
                  ? 'backend-status--ready'
                  : 'backend-status--pending'
            }`}
          >
            <span className="backend-status__dot" aria-hidden="true" />
            <span>
              {backendOnline === null
                ? 'Checking AI service...'
                : backendOnline === false
                  ? 'Flask Backend Offline'
                  : modelStatus?.ready
                    ? `AI Vision Active (${modelStatus.framework || 'Ready'})`
                    : 'Backend Online · Add GEMINI_API_KEY'}
            </span>
          </div>
        </div>

        <header className="detection-header">
          <span className="section-eyebrow">
            {flower.scientificName} · AI Diagnostics
          </span>
          <h1 className="section-heading">
            {flower.name} AI Disease Detection
          </h1>
          <p className="section-subtitle">
            {predictionResult
              ? `Diagnostic report and agricultural management guidance for your submitted ${flower.name.toLowerCase()} photograph.`
              : `Submit a clear photograph of your ${flower.name.toLowerCase()} leaf, bud, or flower to run AI-powered disease detection and view verified care guidance.`}
          </p>
        </header>

        {predictionResult ? (
          <>
            <DiseaseResultsView
              flowerId={flower.id}
              result={predictionResult}
              previewUrl={previewUrl}
              onAnalyzeAnother={handleAnalyzeAnother}
            />
            {showDiseaseChat && (
              <DiseaseChatWidget
                key={`${predictionResult.flower}-${predictionResult.disease}`}
                result={predictionResult}
              />
            )}
          </>
        ) : (
          <>
            {backendOnline && modelStatus && !modelStatus.ready && supportedDiseases.length > 0 && (
              <section
                className="demo-panel demo-panel--top"
                aria-label="Interface testing demo mode"
              >
                <div className="demo-panel__copy">
                  <span className="demo-panel__badge">
                    Demo Mode · UI Testing Only
                  </span>
                  <h2>Preview Results Interface (No API Key Configured)</h2>
                  <p>
                    Real AI prediction activates automatically once{' '}
                    <code>GEMINI_API_KEY</code> is added to{' '}
                    <code>backend/.env</code>. Until then, choose any verified{' '}
                    {flower.name.toLowerCase()} condition below to preview the
                    4-tab results page.
                  </p>
                </div>

                <div className="demo-panel__controls">
                  <label htmlFor="demo-disease-select" className="demo-panel__label">
                    Condition to Preview
                  </label>
                  <div className="demo-panel__row">
                    <select
                      id="demo-disease-select"
                      className="demo-panel__select"
                      value={demoDiseaseName}
                      onChange={(e) => setDemoDiseaseName(e.target.value)}
                      disabled={isLoadingDemo}
                    >
                      {supportedDiseases.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name} ({item.category})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary demo-panel__btn"
                      onClick={handleOpenDemoPreview}
                      disabled={!demoDiseaseName || isLoadingDemo}
                    >
                      {isLoadingDemo
                        ? 'Loading Preview...'
                        : 'Preview Results UI (Demo Mode)'}
                    </button>
                  </div>
                </div>
              </section>
            )}

            <ImageUploadPanel
              flowerName={flower.name}
              selectedFile={selectedFile}
              previewUrl={previewUrl}
              isAnalyzing={isAnalyzing}
              errorInfo={errorInfo}
              modelStatus={modelStatus}
              onSelectFile={handleSelectFile}
              onRemoveFile={handleRemoveFile}
              onAnalyze={handleAnalyze}
              onOpenDemoFromAlert={
                supportedDiseases.length > 0 ? handleOpenDemoPreview : undefined
              }
            />

            {supportedDiseases.length > 0 && (
              <section
                className="catalog-preview"
                aria-label={`${flower.name} pathology reference list`}
              >
                <div className="catalog-preview__head">
                  <h2>{flower.name} Pathology Database Coverage</h2>
                  <p>
                    Verified {flower.name.toLowerCase()} conditions documented
                    in the FloriCare knowledge base:
                  </p>
                </div>

                <div className="catalog-preview__grid">
                  {supportedDiseases.map((item) => (
                    <article key={item.id} className="catalog-preview__card">
                      <div className="catalog-preview__top">
                        <h3>{item.name}</h3>
                        <span className="catalog-preview__cat">
                          {item.category}
                        </span>
                      </div>
                      {item.scientific_name && (
                        <p className="catalog-preview__sci">
                          {item.scientific_name}
                        </p>
                      )}
                      <p className="catalog-preview__desc">{item.description}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}

export default function DiseaseDetectionPage() {
  const { flowerId } = useParams()
  const flower = getFlowerById(flowerId)

  if (!flower) {
    return (
      <main className="detection-page">
        <div className="container detection-page__missing">
          <span className="section-eyebrow">Unsupported Crop</span>
          <h1 className="section-heading">Flower module not found</h1>
          <p className="section-subtitle">
            FloriCare AI Disease Detection currently supports Rose and Gerbera.
          </p>
          <Link to="/" className="btn btn-primary detection-page__home-btn">
            <ArrowLeftIcon size={17} />
            <span>Return to Home</span>
          </Link>
        </div>
      </main>
    )
  }

  return <DiseaseDetectionContent key={flower.id} flower={flower} />
}
