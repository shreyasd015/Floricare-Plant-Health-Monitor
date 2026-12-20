import { useId, useRef, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'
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

function formatBytes(bytes, units) {
  const bUnit = units?.bytes || 'B'
  const kbUnit = units?.kb || 'KB'
  const mbUnit = units?.mb || 'MB'
  if (bytes < 1024) return `${bytes} ${bUnit}`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ${kbUnit}`
  return `${(bytes / (1024 * 1024)).toFixed(2)} ${mbUnit}`
}

function getValidationErrorKey(file) {
  if (!file) {
    return 'noFile'
  }

  const ext = file.name.includes('.')
    ? file.name.split('.').pop().toLowerCase()
    : ''
  const mimeValid = ACCEPTED_MIME_TYPES.has(file.type.toLowerCase())
  const extValid = ACCEPTED_EXTENSIONS.has(ext)

  if (!mimeValid && !extValid) {
    return 'unsupported'
  }

  if (file.size === 0) {
    return 'empty'
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'tooLarge'
  }

  return null
}

export default function ImageUploadPanel({
  flowerName,
  flowerLower,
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
  const { dict, t, translateError } = useLanguage()
  const [dragActive, setDragActive] = useState(false)
  const [localErrorKey, setLocalErrorKey] = useState(null)
  const [imageDimensions, setImageDimensions] = useState(null)

  const handleIncomingFile = (file) => {
    if (!file) return
    const validationKey = getValidationErrorKey(file)
    if (validationKey) {
      setLocalErrorKey(validationKey)
      return
    }
    setLocalErrorKey(null)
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

  const localErrorMessage = localErrorKey
    ? dict.uploadPanel?.validationErrors?.[localErrorKey] ||
      t('apiErrors.DEFAULT')
    : null
  const apiErrorMessage = errorInfo ? translateError(errorInfo) : null
  const activeError = localErrorMessage || apiErrorMessage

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

  const alertTitles = dict.uploadPanel?.alertTitles || {}
  const getAlertTitle = () => {
    const code = errorInfo?.code
    if (code && alertTitles[code]) {
      return alertTitles[code]
    }
    return alertTitles.DEFAULT || t('apiErrors.DEFAULT')
  }

  const analyzeButtonLabel = isAnalyzing
    ? isModelReady
      ? t('uploadPanel.analyzingBtn')
      : t('uploadPanel.validatingBtn')
    : isModelReady
      ? t('uploadPanel.analyzeBtn')
      : t('uploadPanel.validateBtn')

  const tipsList = dict.uploadPanel?.tips || []
  const units = dict.uploadPanel?.units || {}
  const pxUnit = units.px || 'px'

  return (
    <section
      className="upload-panel"
      aria-label={t('uploadPanel.sectionAria')}
    >
      <div className="upload-panel__card">
        <div className="upload-panel__header">
          <div>
            <h2 className="upload-panel__title">
              {t('uploadPanel.title', flowerName)}
            </h2>
            <p className="upload-panel__instruction">
              {t('uploadPanel.instruction')}
            </p>
          </div>

          <div className="upload-panel__badges">
            <span className="upload-panel__format-badge">
              {t('uploadPanel.formatsBadge')}
            </span>
            <span className="upload-panel__format-badge">
              {t('uploadPanel.maxSizeBadge')}
            </span>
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
            aria-label={t('uploadPanel.dropzoneAria')}
          >
            <div className="dropzone__icon">
              <UploadCloudIcon size={30} />
            </div>
            <p className="dropzone__headline">
              {t('uploadPanel.dropHeadline', flowerLower || flowerName)}
            </p>
            <p className="dropzone__subtext">{t('uploadPanel.dropSubtext')}</p>
            <span className="btn btn-secondary dropzone__browse">
              {t('uploadPanel.browseBtn')}
            </span>
          </div>
        ) : (
          <div className="preview-stage">
            <div className="preview-stage__media">
              <img
                src={previewUrl}
                alt={t('uploadPanel.previewAlt', flowerName)}
                className="preview-stage__img"
                onLoad={(e) => {
                  setImageDimensions({
                    width: e.currentTarget.naturalWidth,
                    height: e.currentTarget.naturalHeight,
                  })
                }}
                onError={() => {
                  setLocalErrorKey('corrupted')
                  onRemoveFile()
                }}
              />
              {isAnalyzing && (
                <div className="preview-stage__overlay" aria-live="polite">
                  <div className="scanner-ring" aria-hidden="true" />
                  <p className="preview-stage__loading-title">
                    {t('uploadPanel.analyzingTitle', flowerName)}
                  </p>
                  <p className="preview-stage__loading-sub">
                    {t('uploadPanel.analyzingSub')}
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
                  {selectedFile ? formatBytes(selectedFile.size, units) : ''}
                  {imageDimensions
                    ? ` · ${imageDimensions.width} × ${imageDimensions.height} ${pxUnit}`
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
                  <span>{t('uploadPanel.replaceBtn')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary preview-stage__action-btn preview-stage__action-btn--danger"
                  onClick={() => {
                    setLocalErrorKey(null)
                    setImageDimensions(null)
                    onRemoveFile()
                  }}
                  disabled={isAnalyzing}
                >
                  <TrashIcon size={16} />
                  <span>{t('uploadPanel.removeBtn')}</span>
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
                  {t(
                    'uploadPanel.uploadedMeta',
                    errorInfo.image.format,
                    errorInfo.image.width,
                    errorInfo.image.height,
                    errorInfo.image.color_mode,
                  )}
                </p>
              )}
              {isModelNotLoaded && !errorInfo?.image && (
                <p className="upload-alert__hint">
                  {t('uploadPanel.hintMissingKeyNoImg')}
                </p>
              )}
              {isModelNotLoaded && onOpenDemoFromAlert && (
                <div className="upload-alert__actions">
                  <button
                    type="button"
                    className="btn btn-secondary upload-alert__demo-btn"
                    onClick={onOpenDemoFromAlert}
                  >
                    {t('uploadPanel.previewDemoBtn')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="upload-panel__footer">
          <ul className="upload-tips" aria-label={t('uploadPanel.tipsAria')}>
            {tipsList.map((tip) => (
              <li key={tip}>
                <CheckDotIcon size={15} />
                <span>{tip}</span>
              </li>
            ))}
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
            {t('uploadPanel.backendNote')}
          </p>
        )}
      </div>
    </section>
  )
}
