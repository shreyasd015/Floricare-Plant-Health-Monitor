/**
 * Builds Prevention card descriptors keyed strictly by backend/data/diseases.json
 * prevention field names so icons and cadence pills remain accurate across languages.
 */

const HARVEST_PRACTICE_RE =
  /\b(harvested|post-harvest|bruising|grading room|storage box)\w*/i

export function buildPreventionEntries(
  preventionDetails = {},
  englishPreventionDetails = {},
  preventionLabels = {},
) {
  const cadence = preventionLabels.cadence || {}
  const engPreventiveText = String(
    englishPreventionDetails?.preventive_practices ||
      preventionDetails?.preventive_practices ||
      '',
  )
  const isHarvestTopic = HARVEST_PRACTICE_RE.test(engPreventiveText)

  const definitions = [
    {
      key: 'watering_practices',
      label: preventionLabels.watering_practices,
      value: preventionDetails.watering_practices,
      tone: 'teal',
      cadenceLabel: cadence.watering,
    },
    {
      key: 'soil_management',
      label: preventionLabels.soil_management,
      value: preventionDetails.soil_management,
      tone: 'green',
      cadenceLabel: cadence.soil,
    },
    {
      key: 'plant_spacing',
      label: preventionLabels.plant_spacing,
      value: preventionDetails.plant_spacing,
      tone: 'green',
      cadenceLabel: cadence.spacing,
    },
    {
      key: 'sunlight_and_ventilation',
      label: preventionLabels.sunlight_and_ventilation,
      value: preventionDetails.sunlight_and_ventilation,
      tone: 'amber',
      cadenceLabel: cadence.ventilation,
    },
    {
      key: 'hygiene_and_sanitation',
      label: preventionLabels.hygiene_and_sanitation,
      value: preventionDetails.hygiene_and_sanitation,
      tone: 'teal',
      cadenceLabel: cadence.hygiene,
    },
    {
      key: 'regular_inspection',
      label: preventionLabels.regular_inspection,
      value: preventionDetails.regular_inspection,
      tone: 'sky',
      cadenceLabel: cadence.inspection,
    },
    {
      key: 'preventive_practices',
      label: isHarvestTopic
        ? preventionLabels.harvestHandlingTitle ||
          preventionLabels.preventive_practices
        : preventionLabels.preventive_practices,
      value: preventionDetails.preventive_practices,
      tone: 'slate',
      cadenceLabel: isHarvestTopic ? cadence.harvest : cadence.extra,
      isHarvestTopic,
    },
  ]

  return definitions.filter((item) => Boolean(item.value))
}
