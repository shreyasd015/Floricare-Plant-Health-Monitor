import { useId, useRef, useState } from 'react'
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckDotIcon,
  ReplaceIcon,
  ScanEyeIcon,
  TrashIcon,
  UploadCloudIcon,
} from '../Icons'
import './ImageUploadPanel.css'

const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])
const ACCEPTED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp'])
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function validateFile(file) {
  if (!file) {
    return 'Please select an image file to analyze.'
  }

  const ext = file.name.includes('.')
    ? file.name.split('.').pop().toLowerCase()
    : ''
  const mimeValid = ACCEPTED_MIME_TYPES.has(file.type.toLowerCase())
  const extValid = ACCEPTED_EXTENSIONS.has(ext)

  if (!mimeValid && !extValid) {
    return 'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.'
  }

  if (file.size === 0) {
    return 'The selected file is empty or corrupted. Please choose another image.'
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Image exceeds the 10 MB size limit. Please compress or choose a smaller file.'
  }

  return null
}

export default function ImageUploadPanel({
  flowerName,
  selectedFile,
  previewUrl,
  isAnalyzing,
  errorInfo,
  modelStatus,
  onSelectFile,
  onRemoveFile,
  onAnalyze,
  onOpenDemoFromAlert,
}) {
  const inputId = useId()
  const fileInputRef = useRef(null)
  const [dragActive, setDragActive] = useState(false)
  const [localError, setLocalError] = useState(null)
  const [imageDimensions, setImageDimensions] = useState(null)

  const handleIncomingFile = (file) => {
    if (!file) return
    const validationError = validateFile(file)
    if (validationError) {
      setLocalError(validationError)
      return
    }
    setLocalError(null)
    setImageDimensions(null)
    onSelectFile(file)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()
    setDragActive(false)
    if (isAnalyzing) return
    const file = event.dataTransfer?.files?.[0]
    handleIncomingFile(file)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isAnalyzing && !dragActive) {
      setDragActive(true)
    }
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    event.stopPropagation()
    setDragActive(false)
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    handleIncomingFile(file)
    event.target.value = ''
  }

  const triggerFilePicker = () => {
    if (!isAnalyzing) {
      fileInputRef.current?.click()
    }
  }

  const activeError = localError || errorInfo?.message
  const isModelNotLoaded = errorInfo?.code === 'MODEL_NOT_LOADED'
  const isLowConfidence = errorInfo?.code === 'LOW_CONFIDENCE'
  const isWarningCode =
    isLowConfidence ||
    errorInfo?.code === 'NON_PLANT_IMAGE' ||
    errorInfo?.code === 'FLOWER_MISMATCH' ||
    errorInfo?.code === 'RATE_LIMITED' ||
    errorInfo?.code === 'AI_UNAVAILABLE' ||
    errorInfo?.code === 'AI_TIMEOUT' ||
    errorInfo?.code === 'REQUEST_TIMEOUT'
  const isModelReady = modelStatus?.ready === true

  const getAlertTitle = () => {
    if (isLowConfidence) return 'Image Too Unclear to Identify'
    if (errorInfo?.code === 'NON_PLANT_IMAGE') return 'No Plant Detected in Image'
    if (errorInfo?.code === 'FLOWER_MISMATCH') return 'Different Flower Detected'
    if (errorInfo?.code === 'RATE_LIMITED') return 'AI Service Rate Limit Reached'
    if (errorInfo?.code === 'AI_UNAVAILABLE') return 'AI Service Temporarily Overloaded'
    if (errorInfo?.code === 'AI_TIMEOUT' || errorInfo?.code === 'REQUEST_TIMEOUT') {
      return 'Analysis Request Timed Out'
    }
    if (isModelNotLoaded) return 'Image Validated — AI Prediction Inactive'
    return 'Unable to Complete Analysis'
  }

  const analyzeButtonLabel = isAnalyzing
    ? isModelReady
      ? 'Analyzing Image...'
      : 'Validating Image...'
    : isModelReady
      ? 'Analyze Image'
      : 'Validate Image (AI Inactive)'

  return (
    <section className="upload-panel" aria-label="Plant image upload">
      <div className="upload-panel__card">
        <div className="upload-panel__header">
          <div>
            <h2 className="upload-panel__title">
              Upload {flowerName} Plant Image
            </h2>
            <p className="upload-panel__instruction">
              For better results, upload a clear photograph of the affected
              leaf, flower or plant.
            </p>
          </div>

          <div className="upload-panel__badges">
            <span className="upload-panel__format-badge">
              JPG · JPEG · PNG · WEBP
            </span>
            <span className="upload-panel__format-badge">Max 10 MB</span>
          </div>
        </div>

        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="upload-panel__input"
          onChange={handleFileChange}
          disabled={isAnalyzing}
        />

        {!previewUrl ? (
          <div
            role="button"
            tabIndex={0}
            className={`dropzone ${dragActive ? 'dropzone--active' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={triggerFilePicker}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                triggerFilePicker()
              }
            }}
            aria-label="Drag and drop a plant image here, or press Enter to browse files"
          >
            <div className="dropzone__icon">
              <UploadCloudIcon size={30} />
            </div>
            <p className="dropzone__headline">
              Drag and drop your {flowerName.toLowerCase()} photograph here
            </p>
            <p className="dropzone__subtext">
              or browse directly from your phone, camera roll, or computer
            </p>
            <span className="btn btn-secondary dropzone__browse">
              Browse Device
            </span>
          </div>
        ) : (
          <div className="preview-stage">
            <div className="preview-stage__media">
              <img
                src={previewUrl}
                alt={`Uploaded ${flowerName} plant sample preview`}
                className="preview-stage__img"
                onLoad={(e) => {
                  setImageDimensions({
                    width: e.currentTarget.naturalWidth,
                    height: e.currentTarget.naturalHeight,
                  })
                }}
                onError={() => {
                  setLocalError(
                    'This image file appears corrupted or unreadable in the browser. Please upload a valid photo.',
                  )
                  onRemoveFile()
                }}
              />
              {isAnalyzing && (
                <div className="preview-stage__overlay" aria-live="polite">
                  <div className="scanner-ring" aria-hidden="true" />
                  <p className="preview-stage__loading-title">
                    Analyzing {flowerName} Image...
                  </p>
                  <p className="preview-stage__loading-sub">
                    Running AI model inference and retrieving pathology guidance
                  </p>
                </div>
              )}
            </div>

            <div className="preview-stage__meta">
              <div className="preview-stage__file-info">
                <span className="preview-stage__filename">
                  {selectedFile?.name}
                </span>
                <span className="preview-stage__file-details">
                  {selectedFile ? formatBytes(selectedFile.size) : ''}
                  {imageDimensions
                    ? ` · ${imageDimensions.width} × ${imageDimensions.height}px`
                    : ''}
                </span>
              </div>

              <div className="preview-stage__file-actions">
                <button
                  type="button"
                  className="btn btn-secondary preview-stage__action-btn"
                  onClick={triggerFilePicker}
                  disabled={isAnalyzing}
                >
                  <ReplaceIcon size={16} />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary preview-stage__action-btn preview-stage__action-btn--danger"
                  onClick={() => {
                    setLocalError(null)
                    setImageDimensions(null)
                    onRemoveFile()
                  }}
                  disabled={isAnalyzing}
                >
                  <TrashIcon size={16} />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeError && (
          <div
            role="alert"
            className={`upload-alert ${
              isWarningCode
                ? 'upload-alert--warning'
                : isModelNotLoaded
                  ? 'upload-alert--info'
                  : 'upload-alert--error'
            }`}
          >
            <div className="upload-alert__icon">
              <AlertTriangleIcon size={20} />
            </div>
            <div className="upload-alert__content">
              <strong className="upload-alert__title">{getAlertTitle()}</strong>
              <p className="upload-alert__message">{activeError}</p>
              {isModelNotLoaded && errorInfo?.image && (
                <p className="upload-alert__hint">
                  Verified image metadata: {errorInfo.image.format} ·{' '}
                  {errorInfo.image.width} × {errorInfo.image.height}px{' '}
                  {errorInfo.image.color_mode}. Add <code>GEMINI_API_KEY</code>{' '}
                  in <code>backend/.env</code> to activate live AI vision.
                </p>
              )}
              {isModelNotLoaded && !errorInfo?.image && (
                <p className="upload-alert__hint">
                  Configure <code>GEMINI_API_KEY</code> in{' '}
                  <code>backend/.env</code> and restart the Flask server to
                  activate live AI vision.
                </p>
              )}
              {isModelNotLoaded && onOpenDemoFromAlert && (
                <div className="upload-alert__actions">
                  <button
                    type="button"
                    className="btn btn-secondary upload-alert__demo-btn"
                    onClick={onOpenDemoFromAlert}
                  >
                    Preview Results Interface (Demo Mode)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="upload-panel__footer">
          <ul className="upload-tips" aria-label="Photography tips">
            <li>
              <CheckDotIcon size={15} />
              <span>Natural daylight without harsh glare</span>
            </li>
            <li>
              <CheckDotIcon size={15} />
              <span>Sharp focus on leaf spots, mold, or petals</span>
            </li>
            <li>
              <CheckDotIcon size={15} />
              <span>Single leaf or bloom centered in frame</span>
            </li>
          </ul>

          <button
            type="button"
            className="btn btn-primary upload-panel__submit"
            disabled={!selectedFile || isAnalyzing}
            onClick={onAnalyze}
          >
            <ScanEyeIcon size={18} />
            <span>{analyzeButtonLabel}</span>
            {!isAnalyzing && <ArrowRightIcon size={17} />}
          </button>
        </div>

        {modelStatus && !modelStatus.ready && !activeError && (
          <p className="upload-panel__backend-note">
            Backend connected — add <code>GEMINI_API_KEY</code> in{' '}
            <code>backend/.env</code> to activate live AI vision analysis.
          </p>
        )}
      </div>
    </section>
  )
}
