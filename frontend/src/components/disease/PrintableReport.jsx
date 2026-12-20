import { useLanguage } from '../../context/useLanguage'
import { isHealthyReport, isPlaceholderScientificName } from '../../data/careChecklist'

function formatScanTime(isoString, locale) {
  try {
    const dt = isoString ? new Date(isoString) : new Date()
    return dt.toLocaleString(locale || undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return new Date().toLocaleString()
  }
}

export default function PrintableReport({
  result,
  englishResult,
  previewUrl,
  modelFramework = null,
  language,
  labels,
  checklistBuckets,
  checkedMap,
  showSeverityClarifyNote = false,
}) {
  const { languages, locale, t } = useLanguage()
  const langMeta =
    languages.find((item) => item.code === language) || languages[0]
  const isHealthy = isHealthyReport(result, englishResult)
  const overview = result.overview_details || {}
  const prevention = result.prevention_details || {}
  const additional = result.additional_info || {}
  const aiObs = result.ai_observations || {}
  const references =
    result.references?.length > 0
      ? result.references
      : englishResult?.references || []

  const flowerKey = (englishResult?.flower || result.flower || '')
    .trim()
    .toLowerCase()
  const flowerDisplay =
    result.flower_label ||
    (flowerKey ? t(`flowers.${flowerKey}.name`) : '') ||
    result.flower
  const localizedFlowerSci =
    language === 'en'
      ? englishResult?.scientific_name || ''
      : (flowerKey ? t(`flowers.${flowerKey}.scientificName`) : '') || ''

  const bucketLabels = isHealthy
    ? labels.healthyChecklistBuckets
    : labels.checklistBuckets

  const bucketList = [
    { id: 'immediate', title: bucketLabels.immediate, items: checklistBuckets.immediate },
    { id: 'today', title: bucketLabels.today, items: checklistBuckets.today },
    { id: 'thisWeek', title: bucketLabels.thisWeek, items: checklistBuckets.thisWeek },
  ].filter((g) => g.items.length > 0)

  const engineNote =
    result.detection_source ||
    (modelFramework ? labels.printEngine(modelFramework) : null)
  const showFlowerSci =
    Boolean(localizedFlowerSci) &&
    !isPlaceholderScientificName(englishResult?.scientific_name)
  const showDiseaseSci =
    !isHealthy &&
    Boolean(result.scientific_name) &&
    !isPlaceholderScientificName(englishResult?.scientific_name)

  const preventionLabels = labels.prevention || {}
  const preventionRows = [
    {
      label: preventionLabels.watering_practices,
      value: prevention.watering_practices,
    },
    { label: preventionLabels.soil_management, value: prevention.soil_management },
    { label: preventionLabels.plant_spacing, value: prevention.plant_spacing },
    {
      label: preventionLabels.sunlight_and_ventilation,
      value: prevention.sunlight_and_ventilation,
    },
    {
      label: preventionLabels.hygiene_and_sanitation,
      value: prevention.hygiene_and_sanitation,
    },
    {
      label: preventionLabels.regular_inspection,
      value: prevention.regular_inspection,
    },
    {
      label: preventionLabels.preventive_practices,
      value: prevention.preventive_practices,
    },
  ].filter((item) => Boolean(item.value))

  return (
    <article className="print-report" aria-hidden="true">
      {result.is_demo_preview && (
        <div className="print-report__watermark">{labels.demoWatermark}</div>
      )}

      <header className="print-report__header">
        <div>
          <h1 className="print-report__title">{labels.printTitle}</h1>
          <p className="print-report__subtitle">{labels.printSubtitle}</p>
        </div>
        <div className="print-report__meta-grid">
          <div>
            <span>{labels.printScanDate}:</span>{' '}
            <strong>{formatScanTime(result.analyzed_at, locale)}</strong>
          </div>
          <div>
            <span>{labels.printFlower}:</span>{' '}
            <strong>
              {flowerDisplay}
              {showFlowerSci ? ` (${localizedFlowerSci})` : ''}
            </strong>
          </div>
          <div>
            <span>{labels.printLanguage}:</span>{' '}
            <strong>{langMeta.nativeName}</strong>
          </div>
        </div>
      </header>

      {language !== 'en' && (
        <p className="print-report__note">{labels.translationNotice}</p>
      )}

      <section className="print-report__summary">
        {previewUrl && (
          <div className="print-report__photo">
            <img
              src={previewUrl}
              alt={t('uploadPanel.previewAlt', flowerDisplay)}
            />
          </div>
        )}
        <div className="print-report__assessment">
          <h2>{isHealthy ? labels.healthyBannerTitle : labels.printPreliminary}</h2>
          <p className="print-report__disease">
            <strong>{result.disease}</strong>
            {showDiseaseSci ? ` (${result.scientific_name})` : ''}
          </p>
          <p>
            <strong>
              {isHealthy ? labels.healthStatusHeading : labels.severityHeading}:
            </strong>{' '}
            {isHealthy
              ? labels.routineCareBadge
              : result.severity_label || result.severity}{' '}
            — {result.severity_explanation}
          </p>
          {!isHealthy && showSeverityClarifyNote && (
            <p className="print-report__clarify">{labels.severityClarifyNote}</p>
          )}
          {aiObs.visual_reasoning && (
            <p>
              <strong>{labels.printVisualObs}</strong> {aiObs.visual_reasoning}
            </p>
          )}
          {result.image_metadata && (
            <p className="print-report__img-meta">
              {labels.printImageMeta(
                result.image_metadata.format,
                result.image_metadata.width,
                result.image_metadata.height,
              )}
            </p>
          )}
          {!isHealthy && aiObs.observed_symptoms?.length > 0 && (
            <div>
              <strong>{labels.printVisibleSymptoms}</strong>
              <ul>
                {aiObs.observed_symptoms.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {isHealthy ? (
        <>
          <section className="print-report__section">
            <h2>{labels.whatLooksGoodHeading}</h2>
            <p>{overview.what_is_it || result.description}</p>
          </section>

          {preventionRows.length > 0 && (
            <section className="print-report__section">
              <h2>{labels.printCarePreventionHeading}</h2>
              <ul className="print-report__prevention">
                {preventionRows.map((item) => (
                  <li key={item.label}>
                    <strong>{item.label}:</strong> {item.value}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <section className="print-report__section">
          <h2>{labels.printVerifiedGuidance}</h2>
          <p>{overview.what_is_it || result.description}</p>
          {overview.spread_mechanism && (
            <p>
              <strong>{labels.printSpread}</strong> {overview.spread_mechanism}
            </p>
          )}
          {result.causes?.length > 0 && (
            <div className="print-report__cols">
              <div>
                <h3>{labels.tabs.symptoms}</h3>
                <ul>
                  {(result.symptoms || []).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>{labels.printCauses}</h3>
                <ul>
                  {result.causes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="print-report__section">
        <h2>
          {isHealthy ? labels.routineChecklistHeading : labels.checklistHeading}
        </h2>
        <div className="print-report__checklist-grid">
          {bucketList.map((group) => (
            <div key={group.id} className="print-report__bucket">
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => {
                  const checked = Boolean(checkedMap[item.key])
                  return (
                    <li key={item.key}>
                      <span className="print-checkbox">
                        {checked ? '[✓]' : '[ ]'}
                      </span>{' '}
                      <span>{item.text}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="print-report__section">
        <h2>
          {isHealthy ? labels.watchOutHeading : labels.escalationSubheading}
        </h2>
        <ul>
          {labels.redFlags.map((flag) => (
            <li key={flag}>{flag}</li>
          ))}
        </ul>
        {additional.when_to_consult_expert && (
          <p className="print-report__expert">
            <strong>{labels.expertConsultLabel}:</strong>{' '}
            {additional.when_to_consult_expert}
          </p>
        )}
        <p className="print-report__kvk">{labels.kvkAdvice}</p>
        <p className="print-report__kcc">
          <strong>{labels.kccTitle}:</strong> {labels.kccNumber} ({labels.kccHours})
        </p>
      </section>

      <section className="print-report__section">
        <h2>{labels.referencesSubheading}</h2>
        {references.length > 0 ? (
          <ul>
            {references.map((ref) => (
              <li key={ref.url || ref.title}>
                <strong>{ref.title}</strong> — {ref.source}
              </li>
            ))}
          </ul>
        ) : (
          <p>{labels.missingRefPlaceholder}</p>
        )}
      </section>

      <footer className="print-report__disclaimer">
        <p>{labels.printDisclaimer}</p>
        {engineNote && <p className="print-report__engine">{engineNote}</p>}
      </footer>
    </article>
  )
}
