import { useMemo, useState } from 'react'
import {
  ICAR_DFR_CHANNEL_CARD,
  OFFICIAL_YOUTUBE_CHANNELS,
  VERIFIED_TREATMENT_VIDEOS,
  buildDynamicVideoSearches,
} from '../../data/treatmentVideos'
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckDotIcon,
  CloudSunIcon,
  CopyIcon,
  ExternalLinkIcon,
  LeafIcon,
  PackageCheckIcon,
  PlayIcon,
  ScissorsIcon,
  ShieldCheckIcon,
  SunIcon,
  WindIcon,
} from '../Icons'
import SprayWindowWidget from '../weather/SprayWindowWidget'
import './TreatmentPlaybook.css'

const SINGLE_SITE_FRAC_GROUPS = new Set(['1', '3', '11'])
const FRAC_SELECTOR_OPTIONS = ['M1', 'M2', 'M3', 'M4', 'M5', '1', '3', '11', 'NC']

function resolveBioProfileKey(bio, englishBio = null) {
  const combined = `${englishBio?.name || bio?.name || ''} ${
    englishBio?.type || bio?.type || ''
  }`.toLowerCase()
  if (/bicarbonate|ಬೈಕಾರ್ಬೊನೇಟ್|बाइकार्बोनेट/.test(combined)) {
    return 'bicarbonate'
  }
  if (/\boil\b|\bneem\b|ತೈಲ|ಎಣ್ಣೆ|ಬೇವು|तेल|नीम|कडुलिंब/.test(combined)) {
    return 'oil'
  }
  if (/trichoderma|gliocladium|ಟ್ರೈಕೋಡರ್ಮಾ|ट्राइकोडर्मा|ट्रायकोडर्मा/.test(combined)) {
    return 'fungal'
  }
  if (
    /bacillus|streptomyces|pseudomonas|ಬ್ಯಾಸಿಲಸ್|बैसिलस/.test(combined)
  ) {
    return 'bacterial'
  }
  return 'general'
}

export default function TreatmentPlaybook({
  labels,
  reportLanguage = null,
  flowerKey,
  displayFlower,
  displayDisease,
  rawFlower,
  rawDisease,
  englishCatalog = null,
  treatmentsCatalog,
  treatment,
  treatmentFilter,
  setTreatmentFilter,
  audience,
  onChangeAudience,
  onJumpToOverviewPortals,
  planLogs,
  isPlanBusy,
  planError,
  isDemoPreview,
  handleMarkStepDone,
  handleUndoLog,
  compatOptions,
  activeCompatItems,
  compatEval,
  toggleCompatItem,
  clearCompatSelection,
  effectiveLastFrac,
  lastChemicalFrac,
  manualLastFrac,
  setManualLastFrac,
}) {
  const [activeStep, setActiveStep] = useState(1)
  const [showAllSteps, setShowAllSteps] = useState(false)
  const [localStepTicks, setLocalStepTicks] = useState({})
  const [localUsedItems, setLocalUsedItems] = useState({})
  const [localFallbackNote, setLocalFallbackNote] = useState(false)
  const [copiedScript, setCopiedScript] = useState(false)
  const [copiedBioScript, setCopiedBioScript] = useState(false)
  const [showLogDrawer, setShowLogDrawer] = useState(false)
  const [openStep3Tool, setOpenStep3Tool] = useState(null) // null | 'mix' | 'rotation'

  const playbookLabels = labels.treatment.playbook
  const isHomeAudience = audience === 'home'

  const culturalSteps = useMemo(() => {
    if (!treatmentsCatalog) return []
    if (
      isHomeAudience &&
      Array.isArray(treatmentsCatalog.home_cultural) &&
      treatmentsCatalog.home_cultural.length > 0
    ) {
      return treatmentsCatalog.home_cultural
    }
    return treatmentsCatalog.cultural || []
  }, [treatmentsCatalog, isHomeAudience])

  const bioList = useMemo(
    () => treatmentsCatalog?.biological || [],
    [treatmentsCatalog],
  )
  const chemList = useMemo(
    () => treatmentsCatalog?.chemical || [],
    [treatmentsCatalog],
  )

  const isNoChemicals = treatmentFilter === 'organic'
  const resolvedStep = isNoChemicals && activeStep === 3 ? 2 : activeStep

  const isCulturalDone = (step) =>
    planLogs.some((l) => l.action_tier === 'cultural' && l.item_name === step) ||
    Boolean(localStepTicks[step])

  const isOptionUsed = (tier, name) =>
    planLogs.some((l) => l.action_tier === tier && l.item_name === name) ||
    Boolean(localUsedItems[`${tier}:${name}`])

  const doneCount = culturalSteps.filter(isCulturalDone).length
  const totalActionCount = culturalSteps.length
  const progressPct =
    totalActionCount > 0 ? Math.round((doneCount / totalActionCount) * 100) : 0

  const step1Complete =
    totalActionCount > 0 && doneCount === totalActionCount
  const step2Complete = bioList.some((b) => isOptionUsed('biological', b.name))
  const step3Complete = chemList.some((c) =>
    isOptionUsed('chemical', c.active_ingredient),
  )

  const shopScriptText = useMemo(() => {
    if (isHomeAudience && typeof playbookLabels.nurseryScriptTemplate === 'function') {
      return playbookLabels.nurseryScriptTemplate(displayFlower, displayDisease)
    }
    if (typeof playbookLabels.shopScriptTemplate === 'function') {
      return playbookLabels.shopScriptTemplate(displayFlower, displayDisease)
    }
    return `I have a ${displayFlower} plant showing signs of ${displayDisease}. Please suggest a CIB&RC-registered product for this crop, show me the safe pack dose, and confirm any waiting gap.`
  }, [isHomeAudience, playbookLabels, displayFlower, displayDisease])

  const videoCards = useMemo(() => {
    const byId = {}

    VERIFIED_TREATMENT_VIDEOS.filter(
      (v) => !v.flowerMatch || v.flowerMatch === flowerKey,
    ).forEach((v) => {
      byId[v.id] = {
        ...v,
        title: playbookLabels.videoTitles[v.titleKey],
        tag: playbookLabels.videoTags[v.tagKey],
        langLabel: playbookLabels.videoLangs[v.languageTagKey],
      }
    })

    buildDynamicVideoSearches({
      flowerName: rawFlower || displayFlower,
      diseaseName: rawDisease || displayDisease,
    }).forEach((s) => {
      byId[s.id] = {
        ...s,
        title:
          s.kind === 'care'
            ? playbookLabels.searchCareTitle(displayFlower, displayDisease)
            : playbookLabels.searchOrganicTitle(displayFlower),
        tag:
          s.kind === 'care'
            ? playbookLabels.videoTags.searchCare
            : playbookLabels.videoTags.searchOrganic,
        langLabel: playbookLabels.videoTags.youtubeSearch,
      }
    })

    byId[ICAR_DFR_CHANNEL_CARD.id] = {
      ...ICAR_DFR_CHANNEL_CARD,
      title: playbookLabels.icarDfrChannelTitle,
      tag: playbookLabels.icarDfrTag,
      langLabel: playbookLabels.youtubeOfficialLang,
    }

    const cropVideoId =
      flowerKey === 'gerbera' ? 'icar-gerbera-podcast' : 'kvk-rose-pruning'

    const orderedIds = isHomeAudience
      ? [
          cropVideoId,
          'search-organic',
          'search-care',
          'fao-ppe',
          'uhf-pesticides',
          ICAR_DFR_CHANNEL_CARD.id,
        ]
      : [
          'fao-ppe',
          'uhf-pesticides',
          cropVideoId,
          ICAR_DFR_CHANNEL_CARD.id,
          'search-care',
          'search-organic',
        ]

    return orderedIds.map((id) => byId[id]).filter(Boolean)
  }, [
    flowerKey,
    rawFlower,
    displayFlower,
    rawDisease,
    displayDisease,
    playbookLabels,
    isHomeAudience,
  ])

  const footerChannels = OFFICIAL_YOUTUBE_CHANNELS.filter(
    (ch) => ch.id !== 'icar-dfr',
  )

  const handleToggleCulturalDone = async (step) => {
    const nextState = !isCulturalDone(step)
    setLocalStepTicks((prev) => ({ ...prev, [step]: nextState }))
    if (nextState && handleMarkStepDone) {
      const ok = await handleMarkStepDone({
        actionTier: 'cultural',
        itemName: step,
      })
      if (!ok) {
        setLocalFallbackNote(true)
      }
    }
  }

  const handleMarkOptionUsed = async (tier, name, fracGroup = null) => {
    const key = `${tier}:${name}`
    setLocalUsedItems((prev) => ({ ...prev, [key]: true }))
    if (handleMarkStepDone) {
      const ok = await handleMarkStepDone({
        actionTier: tier,
        itemName: name,
        fracGroup,
      })
      if (!ok) {
        setLocalFallbackNote(true)
      }
    }
  }

  const copyTextToClipboard = async (text, onStatus) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.setAttribute('readonly', '')
        ta.style.position = 'absolute'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      onStatus(true)
      window.setTimeout(() => onStatus(false), 2200)
    } catch {
      onStatus(false)
    }
  }

  const bioNamesText = useMemo(
    () => bioList.map((b) => b.name).join(', '),
    [bioList],
  )

  const bioScriptText = useMemo(() => {
    const opts = bioOptionsFallback(bioNamesText)
    if (typeof playbookLabels.bioScriptTemplate === 'function') {
      return playbookLabels.bioScriptTemplate(displayFlower, displayDisease, opts)
    }
    return `Hello, I have a ${displayFlower} plant with ${displayDisease}. Do you have a crop-labelled bio-fungicide (such as ${opts})? Please confirm the pack dose and storage expiry.`
  }, [playbookLabels, displayFlower, displayDisease, bioNamesText])

  function bioOptionsFallback(names) {
    return names || 'bio-fungicide'
  }

  const handleCopyScript = () => copyTextToClipboard(shopScriptText, setCopiedScript)
  const handleCopyBioScript = () =>
    copyTextToClipboard(bioScriptText, setCopiedBioScript)

  const handleScrollToVideos = () => {
    const el = document.getElementById('playbook-videos')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const bioGridClass =
    bioList.length <= 1
      ? 'playbook-card-grid playbook-card-grid--1'
      : bioList.length === 2
        ? 'playbook-card-grid playbook-card-grid--2'
        : 'playbook-card-grid playbook-card-grid--3'

  const showStep1 = showAllSteps || resolvedStep === 1
  const showStep2 = showAllSteps || resolvedStep === 2
  const showStep3 = !isNoChemicals && (showAllSteps || resolvedStep === 3)

  return (
    <div className="playbook-shell">
      {/* 1. Ultra-Clean Top Bar (1 Simple Row) */}
      <div className="playbook-topbar">
        <div
          className="playbook-segmented"
          role="group"
          aria-label={playbookLabels.audienceAria}
        >
          <button
            type="button"
            className={`playbook-seg-btn ${isHomeAudience ? 'is-active' : ''}`}
            aria-pressed={isHomeAudience}
            onClick={() => onChangeAudience('home')}
          >
            {playbookLabels.audienceHome}
          </button>
          <button
            type="button"
            className={`playbook-seg-btn ${!isHomeAudience ? 'is-active' : ''}`}
            aria-pressed={!isHomeAudience}
            onClick={() => onChangeAudience('farm')}
          >
            {playbookLabels.audienceFarm}
          </button>
        </div>

        <button
          type="button"
          className={`playbook-switch-pill ${isNoChemicals ? 'is-active' : ''}`}
          aria-pressed={isNoChemicals}
          onClick={() => {
            const nextNoChem = !isNoChemicals
            setTreatmentFilter(nextNoChem ? 'organic' : 'all')
            if (nextNoChem && activeStep === 3) {
              setActiveStep(2)
            }
          }}
        >
          <span className="playbook-switch-dot" aria-hidden="true" />
          <span>{playbookLabels.noChemicalsToggle}</span>
        </button>

        <div className="playbook-topbar__right">
          <div className="playbook-progress-pill">
            <span className="playbook-progress-label">
              {playbookLabels.progressText(doneCount, totalActionCount)}
            </span>
            <div className="playbook-progress-track" aria-hidden="true">
              <div
                className="playbook-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            className={`playbook-log-btn ${planLogs.length > 0 ? 'has-logs' : ''} ${
              showLogDrawer ? 'is-open' : ''
            }`}
            disabled={planLogs.length === 0 && !showLogDrawer}
            aria-expanded={showLogDrawer}
            onClick={() => setShowLogDrawer((prev) => !prev)}
          >
            {playbookLabels.logButton(planLogs.length)}
          </button>
        </div>
      </div>

      {/* Inline Compact Log & Undo Popover / Drawer */}
      {showLogDrawer && (
        <section
          className="playbook-log-drawer"
          aria-label={playbookLabels.logDrawerTitle}
        >
          <div className="playbook-log-drawer__head">
            <strong>{playbookLabels.logDrawerTitle}</strong>
            <button
              type="button"
              className="playbook-log-drawer__close"
              onClick={() => setShowLogDrawer(false)}
            >
              ×
            </button>
          </div>
          {isDemoPreview && (
            <p className="treatment-plan-box__demo">{labels.treatment.planDemoNote}</p>
          )}
          {planLogs.length === 0 ? (
            <p className="playbook-log-drawer__empty">
              {playbookLabels.logDrawerEmpty}
            </p>
          ) : (
            <ul className="treatment-logs-list">
              {planLogs.map((log) => (
                <li key={log.id} className="treatment-log-row">
                  <div className="treatment-log-row__main">
                    <span
                      className={`treatment-log-tier treatment-log-tier--${log.action_tier}`}
                    >
                      {log.performed_at}
                    </span>
                    <strong>{log.item_name}</strong>
                    {log.frac_group && (
                      <span className="frac-pill frac-pill--small">
                        {log.frac_group}
                      </span>
                    )}
                    {log.notes && (
                      <span className="treatment-log-row__note">— {log.notes}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="treatment-log-row__undo"
                    onClick={() => handleUndoLog(log.id)}
                    disabled={isPlanBusy}
                  >
                    {labels.treatment.undoBtn}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {(localFallbackNote || planError) && (
        <p className="playbook-fallback-note" role="status">
          {playbookLabels.savedLocallyNote}
        </p>
      )}

      {/* 2. Guided 3-Step Switcher */}
      {treatmentsCatalog ? (
        <div className="playbook-stepper-wrap">
          <div className="playbook-stepper-meta-row">
            <button
              type="button"
              className="playbook-view-toggle"
              onClick={() => setShowAllSteps((prev) => !prev)}
            >
              {showAllSteps
                ? playbookLabels.stepViewLink
                : playbookLabels.showAllStepsLink}
            </button>
          </div>

          <div
            className={`playbook-stepper-header ${
              isNoChemicals ? 'playbook-stepper-header--2' : ''
            }`}
            role="tablist"
            aria-label={labels.tabs.treatment}
          >
            <button
              type="button"
              role="tab"
              aria-selected={!showAllSteps && resolvedStep === 1}
              className={`step-tab-card step-tab-card--mint ${
                !showAllSteps && resolvedStep === 1 ? 'is-active' : ''
              }`}
              onClick={() => {
                setActiveStep(1)
                setShowAllSteps(false)
              }}
            >
              <span className="step-tab-card__icon">
                <ScissorsIcon size={17} />
              </span>
              <div className="step-tab-card__copy">
                <strong>{playbookLabels.step1TabTitle}</strong>
                <span>{playbookLabels.step1TabMeta}</span>
              </div>
              {step1Complete && (
                <span className="step-tab-card__check" aria-hidden="true">
                  <CheckDotIcon size={15} />
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!showAllSteps && resolvedStep === 2}
              className={`step-tab-card step-tab-card--teal ${
                !showAllSteps && resolvedStep === 2 ? 'is-active' : ''
              }`}
              onClick={() => {
                setActiveStep(2)
                setShowAllSteps(false)
              }}
            >
              <span className="step-tab-card__icon">
                <LeafIcon size={17} />
              </span>
              <div className="step-tab-card__copy">
                <strong>{playbookLabels.step2TabTitle}</strong>
                <span>{playbookLabels.step2TabMeta}</span>
              </div>
              {step2Complete && (
                <span className="step-tab-card__check" aria-hidden="true">
                  <CheckDotIcon size={15} />
                </span>
              )}
            </button>

            {!isNoChemicals && (
              <button
                type="button"
                role="tab"
                aria-selected={!showAllSteps && resolvedStep === 3}
                className={`step-tab-card step-tab-card--sand ${
                  !showAllSteps && resolvedStep === 3 ? 'is-active' : ''
                }`}
                onClick={() => {
                  setActiveStep(3)
                  setShowAllSteps(false)
                }}
              >
                <span className="step-tab-card__icon">
                  <ShieldCheckIcon size={17} />
                </span>
                <div className="step-tab-card__copy">
                  <strong>{playbookLabels.step3TabTitle}</strong>
                  <span>{playbookLabels.step3TabMeta}</span>
                </div>
                {step3Complete && (
                  <span className="step-tab-card__check" aria-hidden="true">
                    <CheckDotIcon size={15} />
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Step 1 Panel: Do Today (Home / Pots vs Garden / Farm) */}
          {showStep1 && culturalSteps.length > 0 && (
            <section
              className="playbook-step-panel"
              aria-label={playbookLabels.actionsTitle}
            >
              <header className="playbook-panel-head">
                <h3>{playbookLabels.actionsTitle}</h3>
                <p>
                  {isHomeAudience
                    ? playbookLabels.actionsSubHome
                    : playbookLabels.actionsSubFarm}
                </p>
              </header>

              <div
                className={`playbook-actions-grid ${
                  culturalSteps.length >= 4 ? 'playbook-actions-grid--2' : ''
                }`}
              >
                {culturalSteps.map((step, idx) => {
                  const isDone = isCulturalDone(step)
                  const isOddSpan =
                    culturalSteps.length >= 4 &&
                    culturalSteps.length % 2 === 1 &&
                    idx === culturalSteps.length - 1

                  return (
                    <article
                      key={step}
                      className={`playbook-action-card ${isDone ? 'is-done' : ''} ${
                        isOddSpan ? 'playbook-action-card--span' : ''
                      }`}
                    >
                      <span className="playbook-action-card__num">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="playbook-action-card__text">{step}</p>
                      <button
                        type="button"
                        className={`playbook-done-circle ${isDone ? 'is-done' : ''}`}
                        disabled={isPlanBusy}
                        aria-pressed={isDone}
                        onClick={() => handleToggleCulturalDone(step)}
                      >
                        <CheckDotIcon size={15} />
                        <span>{labels.treatment.doneLabel}</span>
                      </button>
                    </article>
                  )
                })}
              </div>

              {!showAllSteps && (
                <div className="playbook-panel-footer playbook-panel-footer--end">
                  <button
                    type="button"
                    className="playbook-nav-btn playbook-nav-btn--primary"
                    onClick={() => setActiveStep(2)}
                  >
                    <span>{playbookLabels.nextSafeOptionsBtn}</span>
                    <ArrowRightIcon size={16} />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Step 2 Panel: Safe Options */}
          {showStep2 && (
            <section
              className="playbook-step-panel"
              aria-label={playbookLabels.bioTitle}
            >
              <header className="playbook-panel-head">
                <h3>{playbookLabels.bioTitle}</h3>
                <p>{playbookLabels.bioSubtitle}</p>
              </header>

              <p className="step2-audience-tip">
                <LeafIcon size={15} />
                <span>
                  {isHomeAudience
                    ? playbookLabels.step2UsageTipHome
                    : playbookLabels.step2UsageTipFarm}
                </span>
              </p>

              {bioList.length > 0 ? (
                <>
                  <div className={bioGridClass}>
                    {bioList.map((bio, idx) => {
                      const used = isOptionUsed('biological', bio.name)
                      const englishBio = englishCatalog?.biological?.[idx] || null
                      const profileKey = resolveBioProfileKey(bio, englishBio)
                      const profileTip =
                        playbookLabels.bioProfiles?.[profileKey] ||
                        playbookLabels.bioProfiles?.general ||
                        {}

                      return (
                        <article
                          key={bio.name}
                          className="playbook-option-card playbook-option-card--bio"
                        >
                          <div className="playbook-option-card__head">
                            {bio.type && (
                              <span className="playbook-type-pill playbook-type-pill--top">
                                {bio.type}
                              </span>
                            )}
                            <div className="playbook-option-card__title-row">
                              <span className="playbook-option-card__icon">
                                <LeafIcon size={16} />
                              </span>
                              <h4>{bio.name}</h4>
                            </div>
                          </div>

                          {bio.notes && (
                            <p className="playbook-option-card__desc">{bio.notes}</p>
                          )}

                          <ul className="bio-micro-rows">
                            <li>
                              <LeafIcon size={14} />
                              <div>
                                <strong>{playbookLabels.bioRowBestForLabel}:</strong>{' '}
                                <span>{profileTip.bestFor}</span>
                              </div>
                            </li>
                            <li>
                              <SunIcon size={14} />
                              <div>
                                <strong>{playbookLabels.bioRowWhenLabel}:</strong>{' '}
                                <span>{profileTip.when}</span>
                              </div>
                            </li>
                            <li>
                              <AlertTriangleIcon size={14} />
                              <div>
                                <strong>{playbookLabels.bioRowWatchOutLabel}:</strong>{' '}
                                <span>{profileTip.watchOut}</span>
                              </div>
                            </li>
                          </ul>

                          <div className="playbook-option-card__foot">
                            <button
                              type="button"
                              className={`playbook-done-circle playbook-done-circle--nowrap ${
                                used ? 'is-done' : ''
                              }`}
                              disabled={isPlanBusy || used}
                              aria-pressed={used}
                              onClick={() =>
                                handleMarkOptionUsed(
                                  'biological',
                                  bio.name,
                                  bio.frac_group || null,
                                )
                              }
                            >
                              <CheckDotIcon size={14} />
                              <span>
                                {used
                                  ? playbookLabels.usedBadgeLabel
                                  : playbookLabels.markUsedBtn}
                              </span>
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>

                  {bioList.length >= 2 &&
                    bioList.some((bio, idx) => {
                      const k = resolveBioProfileKey(
                        bio,
                        englishCatalog?.biological?.[idx] || null,
                      )
                      return k === 'bacterial' || k === 'fungal'
                    }) && (
                      <div className="bio-shared-warning" role="note">
                        <AlertTriangleIcon size={15} />
                        <span>{playbookLabels.bioSharedMixWarning}</span>
                      </div>
                    )}

                  {/* Compact Copy Bio Question Strip */}
                  <div className="step-question-card step-question-card--bio">
                    <div className="step-question-card__head">
                      <strong>{playbookLabels.bioScriptTitle}</strong>
                      <button
                        type="button"
                        className={`shop-script-copy-btn ${
                          copiedBioScript ? 'is-copied' : ''
                        }`}
                        onClick={handleCopyBioScript}
                      >
                        <CopyIcon size={14} />
                        <span>
                          {copiedBioScript
                            ? playbookLabels.copiedBtn
                            : playbookLabels.copyBtn}
                        </span>
                      </button>
                    </div>
                    <p className="step-question-card__preview">{bioScriptText}</p>
                  </div>
                </>
              ) : (
                <p className="treatment-empty-box">{labels.treatment.tier2Empty}</p>
              )}

              {!isNoChemicals && (
                <p className="step2-handoff-note">{playbookLabels.step2ToStep3Hint}</p>
              )}

              {!showAllSteps && (
                <div className="playbook-panel-footer">
                  <button
                    type="button"
                    className="playbook-nav-btn"
                    onClick={() => setActiveStep(1)}
                  >
                    <ArrowLeftIcon size={16} />
                    <span>{playbookLabels.backBtn}</span>
                  </button>

                  {isNoChemicals ? (
                    <span className="playbook-done-banner">
                      <CheckDotIcon size={15} />
                      <span>{playbookLabels.allDoneNoChemBadge}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="playbook-nav-btn playbook-nav-btn--primary"
                      onClick={() => setActiveStep(3)}
                    >
                      <span>{playbookLabels.nextIfSpreadingBtn}</span>
                      <ArrowRightIcon size={16} />
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Step 3 Panel: If Spreading + Inline Check Mix Safety / Spray Rotation Chips */}
          {showStep3 && (
            <section
              className="playbook-step-panel"
              aria-label={playbookLabels.spreadingTitle}
            >
              <header className="playbook-panel-head">
                <h3>{playbookLabels.spreadingTitle}</h3>
                <p>{playbookLabels.spreadingSubtitle}</p>
              </header>

              <div className="step3-two-zone-card">
                <div className="step3-two-zone-card__left">
                  {chemList.length > 0 ? (
                    <ul className="step3-chem-list">
                      {chemList.map((chem) => {
                        const fracCode = (chem.frac_group || '').trim()
                        const shouldRotate =
                          Boolean(fracCode) &&
                          Boolean(effectiveLastFrac) &&
                          SINGLE_SITE_FRAC_GROUPS.has(effectiveLastFrac) &&
                          fracCode === effectiveLastFrac
                        const used = isOptionUsed('chemical', chem.active_ingredient)

                        return (
                          <li
                            key={chem.active_ingredient}
                            className={`step3-chem-row ${shouldRotate ? 'is-rotate' : ''}`}
                          >
                            <div className="step3-chem-row__top">
                              <div className="step3-chem-row__title">
                                <strong>
                                  {isHomeAudience
                                    ? playbookLabels.step3OptionHeadingHome
                                    : playbookLabels.step3OptionHeadingFarm}
                                </strong>
                                {shouldRotate && (
                                  <span className="rotate-lock-badge">
                                    {labels.treatment.rotateNextBadge}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                className={`playbook-done-circle playbook-done-circle--nowrap ${
                                  used ? 'is-done' : ''
                                }`}
                                disabled={isPlanBusy || used}
                                aria-pressed={used}
                                onClick={() =>
                                  handleMarkOptionUsed(
                                    'chemical',
                                    chem.active_ingredient,
                                    fracCode || null,
                                  )
                                }
                              >
                                <CheckDotIcon size={14} />
                                <span>
                                  {used
                                    ? playbookLabels.usedBadgeLabel
                                    : playbookLabels.markUsedBtn}
                                </span>
                              </button>
                            </div>
                            <p className="step3-chem-row__catalog-name">
                              {chem.active_ingredient}
                            </p>
                            <p className="step3-chem-row__note">
                              {playbookLabels.spreadingShortLine}
                            </p>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="treatment-empty-box">{labels.treatment.tier3Empty}</p>
                  )}

                  {/* Unmistakable Copy Question Strip */}
                  <div className="step-question-card">
                    <div className="step-question-card__head">
                      <strong>
                        {isHomeAudience
                          ? playbookLabels.nurseryScriptHeading
                          : playbookLabels.shopScriptTitle}
                      </strong>
                      <button
                        type="button"
                        className={`shop-script-copy-btn ${copiedScript ? 'is-copied' : ''}`}
                        onClick={handleCopyScript}
                      >
                        <CopyIcon size={14} />
                        <span>
                          {copiedScript ? playbookLabels.copiedBtn : playbookLabels.copyBtn}
                        </span>
                      </button>
                    </div>
                    <p className="step-question-card__preview">{shopScriptText}</p>
                  </div>
                </div>

                <div className="step3-safety-2x2">
                  <div className="safe-spray-item">
                    <ShieldCheckIcon size={18} />
                    <strong>{playbookLabels.safeGlovesTitle}</strong>
                    <span>{playbookLabels.safeGlovesSubSimple}</span>
                  </div>
                  <div className="safe-spray-item">
                    <SunIcon size={18} />
                    <strong>{playbookLabels.safeCoolTitle}</strong>
                    <span>{playbookLabels.safeCoolSub}</span>
                  </div>
                  <div className="safe-spray-item">
                    <WindIcon size={18} />
                    <strong>{playbookLabels.safeDryTitle}</strong>
                    <span>{playbookLabels.safeDrySub}</span>
                  </div>
                  <div className="safe-spray-item">
                    <PackageCheckIcon size={18} />
                    <strong>{playbookLabels.safePackTitle}</strong>
                    <span>{playbookLabels.safePackSubSimple}</span>
                  </div>
                </div>
              </div>

              {/* Action Pills Bar */}
              <div className="step3-tools-bar">
                <div className="step3-tool-chips">
                  {compatOptions.length >= 2 && (
                    <button
                      type="button"
                      className={`step3-action-pill ${
                        openStep3Tool === 'mix' ? 'is-active' : ''
                      }`}
                      aria-expanded={openStep3Tool === 'mix'}
                      onClick={() =>
                        setOpenStep3Tool((prev) => (prev === 'mix' ? null : 'mix'))
                      }
                    >
                      <AlertTriangleIcon size={14} />
                      <span>{playbookLabels.checkMixChip}</span>
                    </button>
                  )}
                  {chemList.length > 0 && (
                    <button
                      type="button"
                      className={`step3-action-pill step3-action-pill--amber ${
                        openStep3Tool === 'rotation' ? 'is-active' : ''
                      }`}
                      aria-expanded={openStep3Tool === 'rotation'}
                      onClick={() =>
                        setOpenStep3Tool((prev) =>
                          prev === 'rotation' ? null : 'rotation',
                        )
                      }
                    >
                      <ShieldCheckIcon size={14} />
                      <span>{playbookLabels.sprayRotationChip}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className={`step3-action-pill ${
                      openStep3Tool === 'weather' ? 'is-active' : ''
                    }`}
                    aria-expanded={openStep3Tool === 'weather'}
                    onClick={() =>
                      setOpenStep3Tool((prev) =>
                        prev === 'weather' ? null : 'weather',
                      )
                    }
                  >
                    <CloudSunIcon size={14} />
                    <span>{playbookLabels.sprayWindowChip}</span>
                  </button>
                </div>

                {onJumpToOverviewPortals && (
                  <button
                    type="button"
                    className="step3-overview-pill"
                    onClick={onJumpToOverviewPortals}
                  >
                    <span>{playbookLabels.checkOverviewPortalsLink}</span>
                    <ArrowRightIcon size={14} />
                  </button>
                )}
              </div>

              {openStep3Tool === 'mix' && compatOptions.length >= 2 && (
                <section
                  className="compat-guard-card"
                  aria-label={labels.treatment.compatTitle}
                >
                  <div className="compat-guard-card__head">
                    <div>
                      <h4>{labels.treatment.compatTitle}</h4>
                      <p>{labels.treatment.compatSubtitle}</p>
                    </div>
                    {activeCompatItems.length > 0 && (
                      <button
                        type="button"
                        className="compat-guard-card__clear"
                        onClick={clearCompatSelection}
                      >
                        {labels.treatment.compatClearBtn}
                      </button>
                    )}
                  </div>

                  <div className="compat-guard-options">
                    {compatOptions.map((opt) => {
                      const checked = activeCompatItems.some(
                        (item) => item.id === opt.id,
                      )
                      return (
                        <label
                          key={opt.id}
                          className={`compat-option-pill ${checked ? 'is-checked' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCompatItem(opt)}
                          />
                          <span>{opt.name}</span>
                          {opt.frac_group && (
                            <span className="frac-pill frac-pill--small">
                              {opt.frac_group}
                            </span>
                          )}
                        </label>
                      )
                    })}
                  </div>

                  {!compatEval.ready ? (
                    <p className="compat-guard-hint">
                      {labels.treatment.compatSelectHint}
                    </p>
                  ) : compatEval.warnings.length === 0 ? (
                    <div className="compat-result compat-result--ok" role="status">
                      <CheckDotIcon size={16} />
                      <span>{labels.treatment.compatNoConflict}</span>
                    </div>
                  ) : (
                    <div className="compat-warnings-stack" role="alert">
                      {compatEval.warnings.map((w, idx) => (
                        <div
                          key={`${w.type}-${w.frac || idx}`}
                          className="compat-result compat-result--warn"
                        >
                          <AlertTriangleIcon size={17} />
                          <span>
                            {w.type === 'sulfur_oil'
                              ? labels.treatment.compatSulfurOilWarning
                              : w.type === 'bio_chem'
                                ? labels.treatment.compatBioChemWarning
                                : `${labels.treatment.compatSameFracWarning} (${w.frac}). ${labels.treatment.compatSameFracAdvice}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {openStep3Tool === 'rotation' && chemList.length > 0 && (
                <div className="rotation-lock-bar">
                  <div className="rotation-lock-bar__control">
                    <label htmlFor="last-frac-select">
                      {labels.treatment.lastSprayedLabel}
                    </label>
                    <select
                      id="last-frac-select"
                      className="rotation-lock-bar__select"
                      value={effectiveLastFrac}
                      onChange={(e) => setManualLastFrac(e.target.value)}
                    >
                      <option value="">{labels.treatment.lastSprayedNone}</option>
                      {FRAC_SELECTOR_OPTIONS.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                    {manualLastFrac === null && lastChemicalFrac && (
                      <span className="rotation-lock-bar__auto">
                        {labels.treatment.lastSprayedAutoNote}
                      </span>
                    )}
                  </div>
                  <div className="rotation-frac-summary">
                    {chemList.map((chem) => {
                      const fracCode = (chem.frac_group || '').trim()
                      return (
                        <span
                          key={chem.active_ingredient}
                          className="frac-pill frac-pill--small"
                        >
                          {chem.active_ingredient}: {fracCode || labels.treatment.fracCheckPack}
                        </span>
                      )
                    })}
                  </div>
                  <p className="rotation-lock-bar__disclaimer">
                    {labels.treatment.fracRotationDisclaimer}{' '}
                    {labels.treatment.multiSiteLowRiskNote}
                  </p>
                </div>
              )}

              {openStep3Tool === 'weather' && (
                <SprayWindowWidget compact language={reportLanguage} />
              )}

              {!showAllSteps && (
                <div className="playbook-panel-footer">
                  <button
                    type="button"
                    className="playbook-nav-btn"
                    onClick={() => setActiveStep(2)}
                  >
                    <ArrowLeftIcon size={16} />
                    <span>{playbookLabels.backBtn}</span>
                  </button>
                  <button
                    type="button"
                    className="playbook-nav-btn playbook-nav-btn--primary"
                    onClick={handleScrollToVideos}
                  >
                    <span>{playbookLabels.watchSafetyVideosBtn} ↓</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="treatment-grid treatment-grid--balanced">
          {[
            {
              title: labels.treatment.groups.immediate_actions,
              items: treatment.immediate_actions,
            },
            {
              title: labels.treatment.groups.cultural_practices,
              items: treatment.cultural_practices,
            },
            {
              title: labels.treatment.groups.biological_options,
              items: treatment.biological_options,
            },
            ...(!isNoChemicals
              ? [
                  {
                    title: labels.treatment.groups.chemical_options,
                    items: treatment.chemical_options,
                  },
                ]
              : []),
          ]
            .filter((group) => group.items && group.items.length > 0)
            .map((group) => (
              <div key={group.title} className="info-block info-block--card">
                <h3>{group.title}</h3>
                <ul className="clean-list">
                  {group.items.map((item) => (
                    <li key={item}>
                      <CheckDotIcon size={15} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}

      {/* 3. Watch & Learn Video Guide Hub (6 Balanced Cards, Audience-Ordered, Flex-Column Fixed) */}
      <section
        id="playbook-videos"
        className="playbook-section playbook-videos-section"
      >
        <header className="playbook-section__head">
          <div>
            <h3>{playbookLabels.videosTitle}</h3>
            <p>{playbookLabels.videosSubtitle}</p>
          </div>
        </header>

        <p className="playbook-video-safety">{playbookLabels.videosSafetyLine}</p>

        <div className="playbook-videos-grid playbook-videos-grid--3">
          {videoCards.map((vid) => (
            <a
              key={vid.id}
              href={vid.url}
              target="_blank"
              rel="noopener noreferrer"
              className="video-guide-card video-guide-card--compact"
            >
              <div
                className={`video-guide-card__thumb video-guide-card__thumb--${vid.accent}`}
              >
                <span className="video-guide-card__play">
                  <PlayIcon size={14} />
                </span>
                <span className="video-guide-card__source">{vid.source}</span>
              </div>
              <div className="video-guide-card__body">
                <div className="video-guide-card__tags">
                  <span className="video-guide-card__tag">{vid.tag}</span>
                  <span className="video-guide-card__lang">{vid.langLabel}</span>
                </div>
                <strong className="video-guide-card__title">{vid.title}</strong>
                <span className="video-guide-card__cta">
                  {playbookLabels.watchOnYoutube} ↗
                </span>
              </div>
            </a>
          ))}
        </div>

        {footerChannels.length > 0 && (
          <div className="official-channels-quiet">
            <span>{playbookLabels.officialChannelsLabel}:</span>
            {footerChannels.map((ch) => (
              <a
                key={ch.id}
                href={ch.url}
                target="_blank"
                rel="noopener noreferrer"
                className="official-channel-link"
              >
                <span>{playbookLabels.officialChannels[ch.nameKey]}</span>
                <ExternalLinkIcon size={13} />
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
