import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckDotIcon,
  ExternalLinkIcon,
  ReplaceIcon,
} from '../Icons'
import './DiseaseResultsView.css'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'symptoms', label: 'Symptoms & Causes' },
  { id: 'treatment', label: 'Treatment' },
  { id: 'prevention', label: 'Prevention' },
]

function getSeverityTone(severity) {
  const val = (severity || '').toLowerCase()
  if (val.includes('high')) return 'high'
  if (val.includes('low')) return 'low'
  return 'moderate'
}

export default function DiseaseResultsView({
  flowerId,
  result,
  previewUrl,
  onAnalyzeAnother,
}) {
  const [activeTab, setActiveTab] = useState('overview')

  const confidencePercent =
    !result.is_demo_preview && typeof result.confidence === 'number'
      ? Math.round(result.confidence * 1000) / 10
      : null

  const severityTone = getSeverityTone(result.severity)
  const overview = result.overview_details || {}
  const treatment = result.treatment_details || {}
  const prevention = result.prevention_details || {}
  const additional = result.additional_info || {}
  const aiObs = result.ai_observations || null

  return (
    <section className="results-view" aria-label="Disease detection results">
      {result.is_demo_preview && (
        <div className="demo-banner" role="status">
          <AlertTriangleIcon size={20} />
          <div>
            <strong>Demo Mode — UI Testing Preview Only</strong>
            <p>
              Real AI disease prediction is inactive until{' '}
              <code>GEMINI_API_KEY</code> is configured in{' '}
              <code>backend/.env</code>. This view displays the verified
              pathology profile you selected for interface testing—not an
              automated AI diagnosis of your image.
            </p>
          </div>
        </div>
      )}

      {!result.is_demo_preview && result.preliminary_disclaimer && (
        <div className="preliminary-banner" role="note">
          <AlertTriangleIcon size={20} />
          <div>
            <strong>Preliminary AI Assessment</strong>
            <p>{result.preliminary_disclaimer}</p>
            {aiObs?.visual_reasoning && (
              <p className="preliminary-banner__reasoning">
                <strong>Observed in photo:</strong> {aiObs.visual_reasoning}
              </p>
            )}
          </div>
        </div>
      )}

      {/* A. Detection Summary & F. Severity */}
      <div className="results-summary-grid">
        <article className="summary-card">
          <div className="summary-card__media">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Analyzed ${result.flower} plant image`}
                className="summary-card__img"
              />
            ) : (
              <div className="summary-card__placeholder">Uploaded Image</div>
            )}
          </div>

          <div className="summary-card__body">
            <div className="summary-card__badges">
              <span className="summary-badge summary-badge--crop">
                {result.flower}
                {result.flower_identified_by_model
                  ? ' (Model Verified)'
                  : ' (Selected Crop)'}
              </span>
              <span
                className={`summary-badge ${
                  result.is_demo_preview
                    ? 'summary-badge--demo'
                    : result.is_healthy
                      ? 'summary-badge--healthy'
                      : 'summary-badge--detected'
                }`}
              >
                {result.is_demo_preview
                  ? 'Demo UI Preview'
                  : result.detection_status}
              </span>
              {result.category && (
                <span className="summary-badge summary-badge--neutral">
                  {result.category}
                </span>
              )}
            </div>

            <h2 className="summary-card__disease">{result.disease}</h2>
            {result.scientific_name && (
              <p className="summary-card__scientific">
                {result.scientific_name}
              </p>
            )}

            <p className="summary-card__desc">{result.description}</p>

            {confidencePercent !== null && (
              <div className="confidence-meter">
                <div className="confidence-meter__top">
                  <span>Model Confidence</span>
                  <strong>{confidencePercent}%</strong>
                </div>
                <div className="confidence-meter__track" aria-hidden="true">
                  <div
                    className="confidence-meter__fill"
                    style={{
                      width: `${Math.min(100, Math.max(0, confidencePercent))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </article>

        <aside className={`severity-card severity-card--${severityTone}`}>
          <div className="severity-card__head">
            <span className="severity-card__eyebrow">Severity &amp; Urgency</span>
            <span className={`severity-pill severity-pill--${severityTone}`}>
              {result.severity_label || result.severity}
            </span>
          </div>

          <p className="severity-card__explanation">
            {result.severity_explanation}
          </p>

          {treatment.immediate_actions?.length > 0 && (
            <div className="severity-card__immediate">
              <h3>Immediate Recommended Actions</h3>
              <ul>
                {treatment.immediate_actions.slice(0, 2).map((step) => (
                  <li key={step}>
                    <CheckDotIcon size={15} />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="severity-card__source">
            {result.severity_source === 'gemini_vision_preliminary'
              ? 'Preliminary severity estimated visually by Gemini Vision; confirm severe outbreaks with an agricultural expert.'
              : result.severity_source === 'model'
                ? 'Severity output provided directly by the AI model.'
                : 'Risk level shown from verified pathology references (not directly measured by the image model).'}
          </p>
        </aside>
      </div>

      {/* Action Bar */}
      <div className="results-actions-bar">
        <div className="results-tabs" role="tablist" aria-label="Disease report sections">
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`results-tab ${isSelected ? 'results-tab--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="results-cta-pair">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onAnalyzeAnother}
          >
            <ReplaceIcon size={16} />
            <span>Analyze Another Image</span>
          </button>
          <Link to={`/flower/${flowerId}`} className="btn btn-secondary">
            <ArrowLeftIcon size={16} />
            <span>Back to Plant Dashboard</span>
          </Link>
        </div>
      </div>

      {/* Tab Content */}
      <div className="results-panel" role="tabpanel">
        {activeTab === 'overview' && (
          <div className="panel-stack">
            <div className="info-grid-2">
              <div className="info-block">
                <h3>What Is This Condition?</h3>
                <p>{overview.what_is_it || result.description}</p>
              </div>
              <div className="info-block">
                <h3>Causal Agent</h3>
                <p>{overview.causal_agent || result.scientific_name || 'N/A'}</p>
              </div>
              <div className="info-block">
                <h3>Affected Plant Parts</h3>
                <ul className="clean-list">
                  {(overview.affected_parts || []).map((part) => (
                    <li key={part}>
                      <CheckDotIcon size={15} />
                      <span>{part}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="info-block">
                <h3>How It Spreads</h3>
                <p>{overview.spread_mechanism || 'N/A'}</p>
              </div>
            </div>

            <div className="divider-line" />

            <div className="additional-section">
              <h3 className="panel-subheading">
                Environmental Context &amp; Grower Guidance
              </h3>
              <div className="info-grid-2">
                {additional.favourable_conditions && (
                  <div className="info-block info-block--tinted">
                    <h4>Favourable Environmental Conditions</h4>
                    <p>{additional.favourable_conditions}</p>
                  </div>
                )}

                {additional.risk_factors?.length > 0 && (
                  <div className="info-block info-block--tinted">
                    <h4>Conditions Increasing Infection Risk</h4>
                    <ul className="clean-list">
                      {additional.risk_factors.map((item) => (
                        <li key={item}>
                          <CheckDotIcon size={15} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {additional.mistakes_to_avoid?.length > 0 && (
                  <div className="info-block info-block--tinted">
                    <h4>Common Mistakes to Avoid</h4>
                    <ul className="clean-list">
                      {additional.mistakes_to_avoid.map((item) => (
                        <li key={item}>
                          <CheckDotIcon size={15} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {additional.when_to_consult_expert && (
                  <div className="info-block info-block--tinted">
                    <h4>When to Consult an Agricultural Expert</h4>
                    <p>{additional.when_to_consult_expert}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'symptoms' && (
          <div className="panel-stack">
            {aiObs?.observed_symptoms?.length > 0 && (
              <div className="info-block info-block--card">
                <h3>AI-Observed Visual Signs in Your Photo</h3>
                <ul className="clean-list">
                  {aiObs.observed_symptoms.map((item) => (
                    <li key={item}>
                      <CheckDotIcon size={15} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="info-grid-2">
              <div className="info-block">
                <h3>Verified Disease Symptoms</h3>
                <p className="info-block__lead">
                  Symptoms associated specifically with {result.flower}{' '}
                  {result.disease}:
                </p>
                <ul className="clean-list clean-list--spacious">
                  {(result.symptoms || []).map((symptom) => (
                    <li key={symptom}>
                      <CheckDotIcon size={16} />
                      <span>{symptom}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="info-block">
                <h3>Primary Causes &amp; Triggers</h3>
                <p className="info-block__lead">
                  Factors driving establishment and spread:
                </p>
                <ul className="clean-list clean-list--spacious">
                  {(result.causes || []).map((cause) => (
                    <li key={cause}>
                      <CheckDotIcon size={16} />
                      <span>{cause}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'treatment' && (
          <div className="panel-stack">
            <div className="safety-callout">
              <AlertTriangleIcon size={20} />
              <div>
                <strong>Agricultural Label &amp; Safety Notice</strong>
                <p>
                  FloriCare does not prescribe arbitrary pesticide dosages. Any
                  chemical or biological product should be verified for crop
                  registration and applied strictly according to the product
                  label and local agricultural extension guidance.
                </p>
              </div>
            </div>

            <div className="treatment-grid">
              {[
                {
                  title: '1. Immediate Actions',
                  items: treatment.immediate_actions,
                },
                {
                  title: '2. Infected Plant Part Management',
                  items: treatment.infected_parts_management,
                },
                {
                  title: '3. Cultural Practices',
                  items: treatment.cultural_practices,
                },
                {
                  title: '4. Biological Treatment Options',
                  items: treatment.biological_options,
                },
                {
                  title: '5. Chemical Treatment Options (Label-Guided)',
                  items: treatment.chemical_options,
                },
                {
                  title: '6. Application Instructions',
                  items: treatment.application_instructions,
                },
                {
                  title: '7. Precautions While Applying Treatments',
                  items: treatment.precautions,
                },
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
          </div>
        )}

        {activeTab === 'prevention' && (
          <div className="panel-stack">
            <div className="prevention-grid">
              {[
                { label: 'Watering Practices', value: prevention.watering_practices },
                { label: 'Soil Management', value: prevention.soil_management },
                { label: 'Plant Spacing', value: prevention.plant_spacing },
                {
                  label: 'Sunlight & Ventilation',
                  value: prevention.sunlight_and_ventilation,
                },
                {
                  label: 'Hygiene & Sanitation',
                  value: prevention.hygiene_and_sanitation,
                },
                { label: 'Regular Inspection', value: prevention.regular_inspection },
                {
                  label: 'Preventive Practices',
                  value: prevention.preventive_practices,
                },
              ]
                .filter((item) => Boolean(item.value))
                .map((item) => (
                  <div key={item.label} className="info-block info-block--card">
                    <h3>{item.label}</h3>
                    <p>{item.value}</p>
                  </div>
                ))}
            </div>

            {result.references?.length > 0 && (
              <div className="references-box">
                <h3>Verified Agricultural References</h3>
                <ul>
                  {result.references.map((ref) => (
                    <li key={ref.title}>
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="reference-link"
                      >
                        <div>
                          <strong>{ref.title}</strong>
                          <span>{ref.source}</span>
                        </div>
                        <ExternalLinkIcon size={16} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
