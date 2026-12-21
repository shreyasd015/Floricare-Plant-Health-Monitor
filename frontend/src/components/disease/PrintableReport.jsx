import { isHealthyReport, isPlaceholderScientificName } from '../../data/careChecklist'
import {
  getLocaleForLanguage,
  normalizeLanguageCode,
  SUPPORTED_LANGUAGES,
  translateKey,
} from '../../i18n'
import { buildPreventionEntries } from '../../utils/preventionHelpers'
import {
  formatObservedClue,
  getCauseIconKind,
} from '../../utils/symptomFormatters'
import {
  CauseKindIcon,
  HighlightedCauseText,
} from './CauseDisplayHelpers'
import {
  HighlightedPreventionText,
  PreventionCardIcon,
} from './PreventionDisplayHelpers'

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

function isPrintSlugLike(value) {
  const clean = (value || '').trim()
  if (!clean || /\s/.test(clean)) return false
  if (clean.toLowerCase() === 'inconclusive_or_other') return true
  return /^[a-z0-9]+(?:[-_][a-z0-9]+)+$/i.test(clean)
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
  treatmentFilter = 'all',
  audience = 'home',
  resolvedPortals = [],
  treatmentLogs = [],
  showSeverityClarifyNote = false,
}) {
  const resolvedLanguage = normalizeLanguageCode(language)
  const languages = SUPPORTED_LANGUAGES
  const locale = getLocaleForLanguage(resolvedLanguage)
  const t = (keyPath, ...args) => translateKey(resolvedLanguage, keyPath, ...args)
  const isHomeAudience = audience === 'home'
  const langMeta =
    languages.find((item) => item.code === resolvedLanguage) || languages[0]
  const isInconclusive = Boolean(
    result.is_inconclusive ||
      englishResult?.is_inconclusive ||
      (englishResult?.category || result.category || '').trim().toLowerCase() ===
        'inconclusive' ||
      (englishResult?.disease || result.disease || '').trim() ===
        'Needs Closer Look',
  )
  const isHealthy = !isInconclusive && isHealthyReport(result, englishResult)
  const certaintyLabels = labels.certainty || {}
  const overview = result.overview_details || {}
  const treatmentsCatalog = result.treatments_catalog || null
  const officialPortals =
    result.official_indian_portals?.length > 0
      ? result.official_indian_portals
      : englishResult?.official_indian_portals || []
  const prevention = result.prevention_details || {}
  const additional = result.additional_info || {}
  const aiObs = result.ai_observations || {}
  const printObservedClues = (
    aiObs.observed_visual_clues?.length > 0
      ? aiObs.observed_visual_clues
      : aiObs.observed_symptoms || []
  )
    .map((s) => formatObservedClue(s))
    .filter((s) => s && !isPrintSlugLike(s))
  const printLookalikes = (aiObs.possible_lookalikes || []).filter(Boolean)
  const printQuickChecks = (aiObs.quick_checks || []).filter(Boolean)
  const rawPrintObs = (
    aiObs.observed_note ||
    aiObs.visual_reasoning ||
    aiObs.candidate_differential ||
    ''
  ).trim()
  const printCandidateDiff =
    rawPrintObs && !isPrintSlugLike(rawPrintObs)
      ? rawPrintObs
      : printObservedClues.join('; ')
  const rawPrintSeverity = (result.severity_explanation || '').trim()
  const safePrintSeverityExplanation =
    rawPrintSeverity && !isPrintSlugLike(rawPrintSeverity)
      ? rawPrintSeverity
      : isHealthy
        ? labels.healthySourceNote
        : labels.severitySourceKb
  const printRetakeTip =
    aiObs.retake_tip && !isPrintSlugLike(aiObs.retake_tip)
      ? aiObs.retake_tip
      : ''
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
    resolvedLanguage === 'en'
      ? englishResult?.scientific_name || ''
      : (flowerKey ? t(`flowers.${flowerKey}.scientificName`) : '') || ''

  const printPortals =
    resolvedPortals.length > 0
      ? resolvedPortals
      : officialPortals.length > 0
        ? officialPortals
        : labels.treatment.defaultPortals || []

  const printCulturalSteps =
    isHomeAudience && treatmentsCatalog?.home_cultural?.length > 0
      ? treatmentsCatalog.home_cultural
      : treatmentsCatalog?.cultural || []

  const activePrintScript =
    isHomeAudience && typeof labels.treatment.playbook.nurseryScriptTemplate === 'function'
      ? labels.treatment.playbook.nurseryScriptTemplate(flowerDisplay, result.disease)
      : labels.treatment.playbook.shopScriptTemplate(flowerDisplay, result.disease)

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

  const preventionRows = buildPreventionEntries(
    prevention,
    englishResult?.prevention_details || {},
    labels.prevention || {},
  )
  const hasOddPrintPrevention =
    preventionRows.length > 1 && preventionRows.length % 2 === 1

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

      {resolvedLanguage !== 'en' && (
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
          <h2>
            {isInconclusive
              ? certaintyLabels.inconclusivePrintTitle
              : isHealthy
                ? labels.healthyBannerTitle
                : labels.printPreliminary}
          </h2>
          <p className="print-report__disease">
            <strong>
              {isInconclusive ? certaintyLabels.inconclusiveTitle : result.disease}
            </strong>
            {showDiseaseSci ? ` (${result.scientific_name})` : ''}
          </p>
          {!isInconclusive && (
            <p>
              <strong>
                {isHealthy ? labels.healthStatusHeading : labels.severityHeading}:
              </strong>{' '}
              {isHealthy
                ? labels.routineCareBadge
                : result.severity_label || result.severity}{' '}
              — {safePrintSeverityExplanation}
            </p>
          )}
          {!isHealthy && !isInconclusive && showSeverityClarifyNote && (
            <p className="print-report__clarify">{labels.severityClarifyNote}</p>
          )}
          {printCandidateDiff && (
            <p>
              <strong>{labels.printVisualObs}</strong> {printCandidateDiff}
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
          {!isHealthy && printObservedClues.length > 0 && (
            <div>
              <strong>{labels.printVisibleSymptoms}</strong>
              <ul>
                {printObservedClues.map((formatted) => (
                  <li key={formatted}>{formatted}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {isInconclusive ? (
        <section className="print-report__section">
          <h2>{certaintyLabels.inconclusiveBadge}</h2>
          <p>{certaintyLabels.inconclusiveSubtitle}</p>
          {printLookalikes.length > 0 && (
            <p>
              <strong>{certaintyLabels.inconclusiveLookalikesHeading}:</strong>{' '}
              {printLookalikes.join(', ')}
            </p>
          )}
          {printQuickChecks.length > 0 && (
            <div>
              <strong>{certaintyLabels.inconclusiveChecksHeading}:</strong>
              <ul>
                {printQuickChecks.map((chk) => (
                  <li key={chk}>{chk}</li>
                ))}
              </ul>
            </div>
          )}
          {printRetakeTip && (
            <p>
              <strong>{certaintyLabels.inconclusiveRetakeHeading}:</strong>{' '}
              {printRetakeTip}
            </p>
          )}
          <p className="print-report__kvk">{labels.kvkAdvice}</p>
          <p className="print-report__kcc">
            <strong>{labels.kccTitle}:</strong> {labels.kccNumber} ({labels.kccHours})
          </p>
        </section>
      ) : isHealthy ? (
        <>
          <section className="print-report__section">
            <h2>{labels.whatLooksGoodHeading}</h2>
            <p>{overview.what_is_it || result.description}</p>
          </section>

          {preventionRows.length > 0 && (
            <section className="print-report__section">
              <h2>{labels.printCarePreventionHeading}</h2>
              <div className="print-prevention-grid">
                {preventionRows.map((item, idx) => {
                  const isFeature =
                    hasOddPrintPrevention && idx === preventionRows.length - 1
                  return (
                    <div
                      key={item.key}
                      className={`print-prevention-card${
                        isFeature ? ' print-prevention-card--feature' : ''
                      }`}
                    >
                      <div className="print-prevention-card__top">
                        <span className="print-prevention-card__title">
                          <span
                            className="print-prevention-card__icon"
                            aria-hidden="true"
                          >
                            <PreventionCardIcon
                              entryKey={item.key}
                              isHarvestTopic={item.isHarvestTopic}
                              size={13}
                            />
                          </span>
                          <strong>{item.label}</strong>
                        </span>
                        {item.cadenceLabel && (
                          <span className="print-prevention-cadence">
                            {item.cadenceLabel}
                          </span>
                        )}
                      </div>
                      <p>
                        <HighlightedPreventionText
                          text={item.value}
                          tokenClassName="print-cause-token"
                        />
                      </p>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          <section className="print-report__section">
            <h2>{labels.printVerifiedGuidance}</h2>
            <p>{overview.what_is_it || result.description}</p>
            {overview.spread_mechanism && (
              <p>
                <strong>{labels.printSpread}</strong> {overview.spread_mechanism}
              </p>
            )}
            {(result.symptoms?.length > 0 || result.causes?.length > 0) && (
              <div className="print-report__cols">
                <div>
                  <h3>{labels.symptoms.verifiedSymptomsHeading}</h3>
                  <ul className="print-report__structured-list">
                    {(result.symptoms || []).map((item, idx) => (
                      <li key={item} className="print-report__structured-row">
                        <span className="print-symptom-num">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3>{labels.symptoms.causesHeading}</h3>
                  <ul className="print-report__structured-list">
                    {(result.causes || []).map((item, idx) => {
                      const rawEnglish = englishResult?.causes?.[idx] || item
                      const iconKind = getCauseIconKind(rawEnglish)
                      return (
                        <li key={item} className="print-report__structured-row">
                          <span
                            className="print-cause-icon"
                            aria-hidden="true"
                          >
                            <CauseKindIcon
                              kind={iconKind}
                              size={13}
                              dotClassName="print-cause-dot"
                            />
                          </span>
                          <span>
                            <HighlightedCauseText
                              text={item}
                              tokenClassName="print-cause-token"
                            />
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>
            )}
          </section>

          {treatmentsCatalog && (
            <section className="print-report__section print-treatment-ladder">
              <h2>{labels.tabs.treatment}</h2>
              <p className="print-report__filter-note">
                {treatmentFilter === 'organic'
                  ? labels.treatment.printFilterOrganic
                  : labels.treatment.printFilterAll}{' '}
                · {labels.treatment.printSetupLabel}:{' '}
                {isHomeAudience
                  ? labels.treatment.playbook.audienceHome
                  : labels.treatment.playbook.audienceFarm}
              </p>

              {printCulturalSteps.length > 0 && (
                <div className="print-treatment-tier">
                  <h3>{labels.treatment.playbook.actionsTitle}</h3>
                  <ul>
                    {printCulturalSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="print-treatment-tier">
                <h3>{labels.treatment.playbook.bioTitle}</h3>
                <p className="print-report__filter-note">
                  {isHomeAudience
                    ? labels.treatment.playbook.step2UsageTipHome
                    : labels.treatment.playbook.step2UsageTipFarm}
                </p>
                {(treatmentsCatalog.biological || []).length > 0 ? (
                  <>
                    <ul>
                      {treatmentsCatalog.biological.map((bio) => (
                        <li key={bio.name}>
                          <strong>{bio.name}</strong>
                          {bio.type ? ` (${bio.type})` : ''}: {bio.notes}
                        </li>
                      ))}
                    </ul>
                    <p className="print-report__filter-note">
                      {labels.treatment.playbook.bioSharedMixWarning}
                    </p>
                    <p className="print-report__filter-note">
                      <strong>{labels.treatment.playbook.bioScriptTitle}:</strong>{' '}
                      {labels.treatment.playbook.bioScriptTemplate(
                        flowerDisplay,
                        result.disease,
                        treatmentsCatalog.biological.map((b) => b.name).join(', '),
                      )}
                    </p>
                  </>
                ) : (
                  <p>{labels.treatment.tier2Empty}</p>
                )}
              </div>

              {treatmentFilter === 'all' && (
                <div className="print-treatment-tier">
                  <h3>{labels.treatment.playbook.spreadingTitle}</h3>
                  {(treatmentsCatalog.chemical || []).length > 0 ? (
                    <div className="print-chem-cards">
                      {treatmentsCatalog.chemical.map((chem) => (
                        <div
                          key={chem.active_ingredient}
                          className="print-chem-card"
                        >
                          <div className="print-chem-card__head">
                            <strong>
                              {isHomeAudience
                                ? labels.treatment.playbook.step3OptionHeadingHome
                                : labels.treatment.playbook.step3OptionHeadingFarm}
                            </strong>
                          </div>
                          <p>{chem.active_ingredient}</p>
                          <p>{labels.treatment.playbook.spreadingShortLine}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>{labels.treatment.tier3Empty}</p>
                  )}
                  <p className="print-report__filter-note">
                    <strong>
                      {isHomeAudience
                        ? labels.treatment.playbook.nurseryScriptHeading
                        : labels.treatment.playbook.shopScriptTitle}
                      :
                    </strong>{' '}
                    {activePrintScript}
                  </p>
                  <p className="print-tier3-safety">
                    {labels.treatment.playbook.safeGlovesTitle} ({labels.treatment.playbook.safeGlovesSubSimple}) ·{' '}
                    {labels.treatment.playbook.safeCoolTitle} ({labels.treatment.playbook.safeCoolSub}) ·{' '}
                    {labels.treatment.playbook.safeDryTitle} ({labels.treatment.playbook.safeDrySub}) ·{' '}
                    {labels.treatment.playbook.safePackTitle} ({labels.treatment.playbook.safePackSubSimple}) ·{' '}
                    <strong>{labels.treatment.step3KccBtn}</strong>
                  </p>
                </div>
              )}

              {treatmentLogs.length > 0 && (
                <div className="print-treatment-tier">
                  <h3>{labels.treatment.printLogsHeading}</h3>
                  <ul>
                    {treatmentLogs.map((log) => (
                      <li key={log.id}>
                        <strong>{log.performed_at}</strong> — {log.item_name}
                        {log.frac_group ? ` [${log.frac_group}]` : ''}
                        {log.notes ? ` (${log.notes})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {preventionRows.length > 0 && (
            <section className="print-report__section">
              <h2>{labels.prevention.headerTitle}</h2>
              <div className="print-prevention-grid">
                {preventionRows.map((item, idx) => {
                  const isFeature =
                    hasOddPrintPrevention && idx === preventionRows.length - 1
                  return (
                    <div
                      key={item.key}
                      className={`print-prevention-card${
                        isFeature ? ' print-prevention-card--feature' : ''
                      }`}
                    >
                      <div className="print-prevention-card__top">
                        <span className="print-prevention-card__title">
                          <span
                            className="print-prevention-card__icon"
                            aria-hidden="true"
                          >
                            <PreventionCardIcon
                              entryKey={item.key}
                              isHarvestTopic={item.isHarvestTopic}
                              size={13}
                            />
                          </span>
                          <strong>{item.label}</strong>
                        </span>
                        {item.cadenceLabel && (
                          <span className="print-prevention-cadence">
                            {item.cadenceLabel}
                          </span>
                        )}
                      </div>
                      <p>
                        <HighlightedPreventionText
                          text={item.value}
                          tokenClassName="print-cause-token"
                        />
                      </p>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </>
      )}

      {!isInconclusive && (
        <>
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
        </>
      )}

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

        {printPortals.length > 0 && (
          <div className="print-treatment-tier">
            <h3>{labels.treatment.portalsHeading}</h3>
            <ul>
              {printPortals.map((portal) => (
                <li key={portal.id || portal.url}>
                  <strong>{portal.title}</strong>
                  {portal.description ? ` — ${portal.description}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <footer className="print-report__disclaimer">
        <p>{labels.printDisclaimer}</p>
        {engineNote && <p className="print-report__engine">{engineNote}</p>}
      </footer>
    </article>
  )
}
