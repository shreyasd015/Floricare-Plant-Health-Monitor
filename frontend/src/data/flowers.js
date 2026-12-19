import gerberaCardImg from '../assets/gerbera-card.jpg'
import roseCardImg from '../assets/rose-card.jpg'

export const FLOWERS = [
  {
    id: 'rose',
    name: 'Rose',
    scientificName: 'Rosa × hybrida',
    focusTag: 'Greenhouse & Cut-Flower',
    description:
      'Intelligent health monitoring and disease detection for Rose cultivation.',
    image: roseCardImg,
    imageAlt:
      'Dew-kissed blooming Rose flower with healthy green leaves in a sunlit greenhouse',
    overview:
      'Tailored environmental baselines and leaf pathology diagnostics for commercial and greenhouse rose varieties.',
  },
  {
    id: 'gerbera',
    name: 'Gerbera',
    scientificName: 'Gerbera jamesonii',
    focusTag: 'Precision Floriculture',
    description:
      'Advanced plant health analysis and monitoring for Gerbera cultivation.',
    image: gerberaCardImg,
    imageAlt:
      'Vibrant sunlit Gerbera daisy flower with healthy foliage in a modern greenhouse',
    overview:
      'Continuous root-zone moisture insights and early petal-and-foliage disease screening built for gerbera growers.',
  },
]

export const PLANNED_SERVICES = [
  {
    id: 'monitoring',
    slug: 'monitoring',
    statusLabel: 'Upcoming Module',
    isAvailable: false,
    title: 'Live Plant Monitoring',
    summary:
      'Real-time greenhouse telemetry and environmental trend tracking (upcoming module).',
    capabilities: [
      'Temperature',
      'Humidity',
      'Soil moisture',
      'Environmental readings',
      'Historical graphs',
    ],
  },
  {
    id: 'disease-detection',
    slug: 'disease-detection',
    statusLabel: 'Active Module',
    isAvailable: true,
    title: 'AI Disease Detection',
    summary:
      'Upload leaf or bloom images for AI-based disease identification and verified treatment advisory.',
    capabilities: [
      'Upload plant image',
      'Identify plant diseases',
      'View disease information',
      'Get treatment recommendations',
      'View preventive measures',
    ],
  },
]

export function getFlowerById(flowerId) {
  return FLOWERS.find((flower) => flower.id === flowerId)
}
