import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CameraIcon,
  CheckDotIcon,
  ReplaceIcon,
  ScanEyeIcon,
  TagIcon,
  TrashIcon,
  UploadCloudIcon,
  XCircleIcon,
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
const MIN_RECOMMENDED_DIM_PX = 400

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
  const mimeValid = ACCEPTED_MIME_TYPES.has((file.type || '').toLowerCase())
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

function normalizeIncomingFile(file) {
  if (!file) return null
  if (file.name && file.name.trim()) return file
  const ext = (file.type || '').split('/')[1] || 'png'
  const cleanExt = ACCEPTED_EXTENSIONS.has(ext.toLowerCase()) ? ext.toLowerCase() : 'png'
  try {
    return new File([file], `pasted-plant-photo.${cleanExt}`, {
      type: file.type || 'image/png',
    })
  } catch {
    return file
  }
}

function inspectImageQuality(imgEl) {
  const width = imgEl?.naturalWidth || 0
  const height = imgEl?.naturalHeight || 0
  const warnings = []

  if (width > 0 && height > 0 && Math.min(width, height) < MIN_RECOMMENDED_DIM_PX) {
    warnings.push({ key: 'lowResolution', width, height })
  }

  try {
    const canvas = document.createElement('canvas')
    const sampleSize = 48
    canvas.width = sampleSize
    canvas.height = sampleSize
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx && width > 0 && height > 0) {
      ctx.drawImage(imgEl, 0, 0, sampleSize, sampleSize)
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize)
      let lumSum = 0
      let count = 0
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 20) continue
        lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
        count += 1
      }
      if (count > 0) {
        const meanLum = lumSum / count
        if (meanLum < 42) {
          warnings.push({ key: 'tooDark' })
        } else if (meanLum > 235) {
          warnings.push({ key: 'washedOut' })
        }
      }
    }
  } catch {
    // Ignore canvas decode/taint errors cleanly — never block upload
  }

  return { width, height, warnings }
}

function ScanProgressOverlay({ scanStages, analyzingTitle }) {
  const [stageIdx, setStageIdx] = useState(0)

  useEffect(() => {
    const timer1 = window.setTimeout(() => setStageIdx(1), 1300)
    const timer2 = window.setTimeout(() => setStageIdx(2), 3000)
    return () => {
      window.clearTimeout(timer1)
      window.clearTimeout(timer2)
    }
  }, [])

  const activeStageText = scanStages[stageIdx] || scanStages[0]

  return (
    <div className="preview-stage__overlay" aria-live="polite">
      <div className="preview-stage__scanline" aria-hidden="true" />
      <div className="scanner-ring" aria-hidden="true" />
      <p className="preview-stage__loading-title">{activeStageText}</p>
      <div className="scan-stages" aria-hidden="true">
        {scanStages.map((stageLabel, idx) => (
          <span
            key={stageLabel}
            className={`scan-stage-dot ${
              idx === stageIdx ? 'is-active' : idx < stageIdx ? 'is-done' : ''
            }`}
          />
        ))}
      </div>
      <p className="preview-stage__loading-sub">{analyzingTitle}</p>
    </div>
  )
}

export default function ImageUploadPanel({
  flowerId,
  flowerName,
  flowerLower,
  selectedFile,
  previewUrl,
  plantLabel = '',
  isAnalyzing,
  errorInfo,
  modelStatus,
  onSelectFile,
  onRemoveFile,
  onPlantLabelChange,
  onAnalyze,
  onOpenDemoFromAlert,
}) {
  const inputId = useId()
  const cameraInputId = useId()
  const labelInputId = useId()
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const { dict, t, translateError } = useLanguage()

  const [dragActive, setDragActive] = useState(false)
  const [localErrorKey, setLocalErrorKey] = useState(null)
  const [imageDimensions, setImageDimensions] = useState(null)
  const [qualityHints, setQualityHints] = useState([])

  const handleIncomingFile = useCallback(
    (rawFile) => {
      const file = normalizeIncomingFile(rawFile)
      if (!file) return
      const validationKey = getValidationErrorKey(file)
      if (validationKey) {
        setLocalErrorKey(validationKey)
        return
      }
      setLocalErrorKey(null)
      setImageDimensions(null)
      setQualityHints([])
      onSelectFile(file)
    },
    [onSelectFile],
  )

  useEffect(() => {
    const handlePaste = (event) => {
      if (isAnalyzing) return
      const target = event.target
      const tag = target?.tagName?.toUpperCase()
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return
      }

      const items = event.clipboardData?.items
      let imageFile = null
      if (items) {
        for (let i = 0; i < items.length; i += 1) {
          if (items[i].type && items[i].type.startsWith('image/')) {
            imageFile = items[i].getAsFile()
            break
          }
        }
      }
      if (!imageFile && event.clipboardData?.files?.length) {
        const candidate = event.clipboardData.files[0]
        if (candidate?.type?.startsWith('image/')) {
          imageFile = candidate
        }
      }
      if (imageFile) {
        event.preventDefault()
        handleIncomingFile(imageFile)
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [isAnalyzing, handleIncomingFile])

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

  const triggerFilePicker = (event) => {
    event?.stopPropagation()
    if (!isAnalyzing) {
      fileInputRef.current?.click()
    }
  }

  const triggerCameraPicker = (event) => {
    event?.stopPropagation()
    if (!isAnalyzing) {
      cameraInputRef.current?.click()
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

  const scanStages = [
    t('uploadPanel.scanStages.checking'),
    t('uploadPanel.scanStages.matching', flowerName),
    t('uploadPanel.scanStages.building'),
  ]

  const photoGuide = dict.uploadPanel?.photoGuide || {}
  const doItems = photoGuide.doItems || dict.uploadPanel?.tips || []
  const avoidItems = photoGuide.avoidItems || []
  const units = dict.uploadPanel?.units || {}
  const pxUnit = units.px || 'px'
  const labelPlaceholder =
    (flowerId && dict.uploadPanel?.plantLabelPlaceholders?.[flowerId]) ||
    t('uploadPanel.plantLabelPlaceholder')

  const renderQualityWarningText = (hint) => {
    if (hint.key === 'lowResolution') {
      return t('uploadPanel.qualityChecks.lowResolution', hint.width, hint.height)
    }
    return t(`uploadPanel.qualityChecks.${hint.key}`)
  }

  return (
    <section
      className="upload-panel screen-only"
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

        <input
          ref={cameraInputRef}
          id={cameraInputId}
          type="file"
          accept="image/*"
          capture="environment"
          className="upload-panel__input"
          onChange={handleFileChange}
          disabled={isAnalyzing}
        />

        <div className="scan-studio__grid">
          <div className="scan-studio__primary">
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
                  <UploadCloudIcon size={26} />
                </div>
                <p className="dropzone__headline">
                  {t('uploadPanel.dropHeadline', flowerLower || flowerName)}
                </p>
                <p className="dropzone__subtext">{t('uploadPanel.dropSubtext')}</p>

                <div className="dropzone__actions">
                  <button
                    type="button"
                    className="btn btn-secondary dropzone__btn"
                    onClick={triggerFilePicker}
                    disabled={isAnalyzing}
                  >
                    <UploadCloudIcon size={16} />
                    <span>{t('uploadPanel.browseBtn')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary dropzone__btn"
                    onClick={triggerCameraPicker}
                    disabled={isAnalyzing}
                  >
                    <CameraIcon size={16} />
                    <span>{t('uploadPanel.takePhotoBtn')}</span>
                  </button>
                </div>

                <p className="dropzone__paste-hint">
                  {t('uploadPanel.pasteHint')}
                </p>
              </div>
            ) : (
              <div className="preview-stage">
                <div className="preview-stage__media">
                  <img
                    src={previewUrl}
                    alt={t('uploadPanel.previewAlt', flowerName)}
                    className="preview-stage__img"
                    onLoad={(e) => {
                      const info = inspectImageQuality(e.currentTarget)
                      setImageDimensions({
                        width: info.width,
                        height: info.height,
                      })
                      setQualityHints(info.warnings)
                    }}
                    onError={() => {
                      setLocalErrorKey('corrupted')
                      setQualityHints([])
                      onRemoveFile()
                    }}
                  />
                  {isAnalyzing && (
                    <ScanProgressOverlay
                      scanStages={scanStages}
                      analyzingTitle={t('uploadPanel.analyzingTitle', flowerName)}
                    />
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
                      <ReplaceIcon size={15} />
                      <span>{t('uploadPanel.replaceBtn')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary preview-stage__action-btn preview-stage__action-btn--danger"
                      onClick={() => {
                        setLocalErrorKey(null)
                        setImageDimensions(null)
                        setQualityHints([])
                        onRemoveFile()
                      }}
                      disabled={isAnalyzing}
                    >
                      <TrashIcon size={15} />
                      <span>{t('uploadPanel.removeBtn')}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {qualityHints.length > 0 && previewUrl && !isAnalyzing && (
              <div className="quality-hint" role="status">
                <AlertTriangleIcon size={16} />
                <div className="quality-hint__list">
                  {qualityHints.map((hint) => (
                    <p key={hint.key}>{renderQualityWarningText(hint)}</p>
                  ))}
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

            <div className="scan-studio__action-bar">
              <div className="plant-label-field">
                <label htmlFor={labelInputId} className="plant-label-field__sr">
                  {t('uploadPanel.plantLabelTitle')}
                </label>
                <TagIcon size={15} />
                <input
                  id={labelInputId}
                  type="text"
                  className="plant-label-field__input"
                  value={plantLabel}
                  onChange={(e) => onPlantLabelChange?.(e.target.value)}
                  maxLength={80}
                  disabled={isAnalyzing}
                  placeholder={labelPlaceholder}
                />
              </div>

              <div className="scan-studio__submit-wrap">
                <button
                  type="button"
                  className="btn btn-primary upload-panel__submit"
                  disabled={!selectedFile || isAnalyzing}
                  title={!selectedFile ? t('uploadPanel.selectPhotoHint') : undefined}
                  onClick={onAnalyze}
                >
                  <ScanEyeIcon size={18} />
                  <span>{analyzeButtonLabel}</span>
                  {!isAnalyzing && <ArrowRightIcon size={17} />}
                </button>
                {!selectedFile && !activeError && (
                  <span className="scan-studio__submit-hint">
                    {t('uploadPanel.selectPhotoHint')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <aside
            className="photo-guide"
            aria-label={t('uploadPanel.tipsAria')}
          >
            <div className="photo-guide__head">
              <h3>{photoGuide.heading || t('uploadPanel.tipsAria')}</h3>
              {photoGuide.subheading && <p>{photoGuide.subheading}</p>}
            </div>

            <div className="photo-guide__groups">
              <div className="photo-guide__group photo-guide__group--do">
                <span className="photo-guide__group-badge">
                  {photoGuide.doHeading || 'Do'}
                </span>
                <ul>
                  {doItems.map((item) => (
                    <li key={item}>
                      <CheckDotIcon size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {avoidItems.length > 0 && (
                <div className="photo-guide__group photo-guide__group--avoid">
                  <span className="photo-guide__group-badge">
                    {photoGuide.avoidHeading || 'Avoid'}
                  </span>
                  <ul>
                    {avoidItems.map((item) => (
                      <li key={item}>
                        <XCircleIcon size={16} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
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
