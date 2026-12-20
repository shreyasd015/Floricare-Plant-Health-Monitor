/**
 * Identify whether a report represents a Healthy Rose or Gerbera scan
 * across live predictions, Demo Mode, or translated payloads.
 */
export function isHealthyReport(result, englishResult = null) {
  const ref = englishResult || result
  if (!ref && !result) return false
  if (result?.is_healthy === true || ref?.is_healthy === true) return true
  if (result?.is_diseased === false || ref?.is_diseased === false) return true

  const category = (ref?.category || result?.category || '').trim().toLowerCase()
  if (category === 'healthy') return true

  const disease = (ref?.disease || result?.disease || '').trim().toLowerCase()
  const id = (ref?.id || result?.id || '').trim().toLowerCase()
  return (
    disease === 'healthy' ||
    disease === 'no disease' ||
    disease === 'healthy plant tissue' ||
    id === 'rose-healthy' ||
    id === 'gerbera-healthy'
  )
}

export function isPlaceholderScientificName(value) {
  const text = (value || '').trim().toLowerCase()
  if (!text) return true
  return (
    text.startsWith('n/a') ||
    text.includes('healthy plant tissue') ||
    text === 'none' ||
    text === 'not applicable'
  )
}

const PASSIVE_HEALTHY_STEP_PATTERNS = [
  /^no\s+(curative|active)?\s*(disease\s+)?treatment\s+(is\s+)?required/i,
  /^no\s+treatment\s+needed\s+unless/i,
  /^not\s+needed\s+unless/i,
  /^avoid\s+unnecessary\s+fungicide/i,
  /^do\s+not\s+apply\s+unnecessary/i,
  /^reserve\s+crop-protection\s+sprays\s+only/i,
  /^monitor\s+regularly\s+and\s+apply\s+protection\s+only/i,
]

export function isPassiveHealthyStep(englishText) {
  const clean = (englishText || '').trim()
  if (!clean) return true
  return PASSIVE_HEALTHY_STEP_PATTERNS.some((pattern) => pattern.test(clean))
}

function shouldIncludeHealthyStep({ category, index, activeText, englishResult }) {
  if (!activeText || !activeText.trim()) return false
  if (
    category === 'biological_options' ||
    category === 'chemical_options' ||
    category === 'application_instructions'
  ) {
    return false
  }
  const refList = englishResult?.treatment_details?.[category]
  const refText =
    Array.isArray(refList) && typeof refList[index] === 'string'
      ? refList[index]
      : activeText
  return !isPassiveHealthyStep(refText)
}

export function getHealthyRoutineBullets(result, englishResult = null, maxItems = 3) {
  const treatment = result?.treatment_details || {}
  const prevention = result?.prevention_details || {}
  const buckets = [
    'immediate_actions',
    'infected_parts_management',
    'cultural_practices',
    'precautions',
  ]
  const bullets = []
  buckets.forEach((category) => {
    ;(treatment[category] || []).forEach((text, index) => {
      if (
        shouldIncludeHealthyStep({
          category,
          index,
          activeText: text,
          englishResult: englishResult || result,
        })
      ) {
        bullets.push(text)
      }
    })
  })
  if (bullets.length < maxItems) {
    const fallbackPrevention = [
      prevention.watering_practices,
      prevention.sunlight_and_ventilation,
      prevention.regular_inspection,
    ]
    fallbackPrevention.forEach((text) => {
      if (text && bullets.length < maxItems && !bullets.includes(text)) {
        bullets.push(text)
      }
    })
  }
  return bullets.slice(0, maxItems)
}

/**
 * Build interactive checklist buckets strictly from verified treatment_details
 * and prevention_details already present in the diagnosis report—never inventing steps.
 */
export function buildCareChecklist(result, options = {}) {
  const { isHealthy = false, englishResult = null } = options
  const refEnglish = englishResult || result
  const treatment = result?.treatment_details || {}
  const prevention = result?.prevention_details || {}

  const addTreatmentGroup = (target, category) => {
    ;(treatment[category] || []).forEach((text, index) => {
      if (
        isHealthy &&
        !shouldIncludeHealthyStep({
          category,
          index,
          activeText: text,
          englishResult: refEnglish,
        })
      ) {
        return
      }
      target.push({
        key: `treat.${category}.${index}`,
        text,
      })
    })
  }

  const immediate = []
  addTreatmentGroup(immediate, 'immediate_actions')
  addTreatmentGroup(immediate, 'infected_parts_management')

  const today = []
  addTreatmentGroup(today, 'cultural_practices')
  if (!isHealthy) {
    addTreatmentGroup(today, 'biological_options')
    addTreatmentGroup(today, 'chemical_options')
    addTreatmentGroup(today, 'application_instructions')
  }
  addTreatmentGroup(today, 'precautions')

  const thisWeek = []
  const preventionKeys = [
    'watering_practices',
    'plant_spacing',
    'sunlight_and_ventilation',
    'hygiene_and_sanitation',
    'soil_management',
    'regular_inspection',
    'preventive_practices',
  ]
  preventionKeys.forEach((field) => {
    if (prevention[field]) {
      thisWeek.push({
        key: `prev.${field}`,
        text: prevention[field],
      })
    }
  })

  return { immediate, today, thisWeek }
}

export function flattenCareChecklistKeys(buckets) {
  return [
    ...buckets.immediate,
    ...buckets.today,
    ...buckets.thisWeek,
  ].map((item) => item.key)
}
