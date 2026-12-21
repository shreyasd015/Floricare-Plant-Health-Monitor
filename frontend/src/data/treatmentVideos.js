export const VERIFIED_TREATMENT_VIDEOS = [
  {
    id: 'fao-ppe',
    url: 'https://www.youtube.com/watch?v=On5ljZo_uB0',
    source: 'UN FAO',
    tagKey: 'allPlants',
    languageTagKey: 'english',
    titleKey: 'faoPpe',
    accent: 'mint',
  },
  {
    id: 'uhf-pesticides',
    url: 'https://www.youtube.com/watch?v=6S2oA_wwhkI',
    source: 'University',
    tagKey: 'safety',
    languageTagKey: 'englishHindi',
    titleKey: 'uhfSafety',
    accent: 'sand',
  },
  {
    id: 'kvk-rose-pruning',
    url: 'https://www.youtube.com/watch?v=aSW1yhz3I2s',
    source: 'KVK',
    tagKey: 'rose',
    languageTagKey: 'kannada',
    titleKey: 'kvkRosePruning',
    accent: 'rose',
    flowerMatch: 'rose',
  },
  {
    id: 'icar-gerbera-podcast',
    url: 'https://www.youtube.com/watch?v=yqe_8JSPod0',
    source: 'ICAR',
    tagKey: 'gerbera',
    languageTagKey: 'english',
    titleKey: 'icarGerbera',
    accent: 'teal',
    flowerMatch: 'gerbera',
  },
]

export const OFFICIAL_YOUTUBE_CHANNELS = [
  {
    id: 'icar-india',
    url: 'https://www.youtube.com/@icarindia',
    nameKey: 'icarIndia',
  },
  {
    id: 'icar-dfr',
    url: 'https://www.youtube.com/@ICAR-DirectorateofFloricultur',
    nameKey: 'icarDfr',
  },
]

export const ICAR_DFR_CHANNEL_CARD = {
  id: 'icar-dfr-channel',
  url: 'https://www.youtube.com/@ICAR-DirectorateofFloricultur',
  source: 'ICAR',
  accent: 'forest',
}

export function buildDynamicVideoSearches({ flowerName, diseaseName }) {
  const flower = (flowerName || 'Rose').trim()
  const disease = (diseaseName || '').trim()

  const careQuery = encodeURIComponent(
    `${flower} ${disease} treatment ICAR KVK`.replace(/\s+/g, ' ').trim(),
  )
  const organicQuery = encodeURIComponent(
    `Trichoderma bio fungicide how to use ${flower}`.replace(/\s+/g, ' ').trim(),
  )

  return [
    {
      id: 'search-care',
      url: `https://www.youtube.com/results?search_query=${careQuery}`,
      source: 'YouTube',
      kind: 'care',
      accent: 'forest',
    },
    {
      id: 'search-organic',
      url: `https://www.youtube.com/results?search_query=${organicQuery}`,
      source: 'YouTube',
      kind: 'organic',
      accent: 'sage',
    },
  ]
}
