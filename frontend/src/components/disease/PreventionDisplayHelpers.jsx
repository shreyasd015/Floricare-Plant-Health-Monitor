import {
  DropletIcon,
  ExpandIcon,
  LayersIcon,
  PackageCheckIcon,
  ScanEyeIcon,
  ScissorsIcon,
  ShieldCheckIcon,
  SunIcon,
} from '../Icons'

const PREVENTION_METRIC_RE =
  /((?:>=?|<=?|≥|≤)\s*\d+(?:\.\d+)?%?(?:\s*[–-]\s*\d+(?:\.\d+)?%)?|\d+(?:\.\d+)?\s*(?:°C)?\s*[–-]\s*\d+(?:\.\d+)?\s*°C|\d+(?:\.\d+)?\s*[–-]\s*\d+(?:\.\d+)?\s*(?:%|hours?|hrs?|days?|cm)|\d+(?:\.\d+)?\+?\s*(?:%|hours?|hrs?|days?|cm))/gi

export function PreventionCardIcon({ entryKey, isHarvestTopic = false, size = 18 }) {
  if (entryKey === 'watering_practices') return <DropletIcon size={size} />
  if (entryKey === 'soil_management') return <LayersIcon size={size} />
  if (entryKey === 'plant_spacing') return <ExpandIcon size={size} />
  if (entryKey === 'sunlight_and_ventilation') return <SunIcon size={size} />
  if (entryKey === 'hygiene_and_sanitation') return <ScissorsIcon size={size} />
  if (entryKey === 'regular_inspection') return <ScanEyeIcon size={size} />
  if (isHarvestTopic) return <PackageCheckIcon size={size} />
  return <ShieldCheckIcon size={size} />
}

export function HighlightedPreventionText({
  text,
  tokenClassName = 'prevention-metric-token',
}) {
  const raw = String(text || '')
  const parts = raw.split(PREVENTION_METRIC_RE)
  if (parts.length <= 1) return raw

  return parts.map((part, idx) =>
    idx % 2 === 1 && part.length > 0 ? (
      <span key={`${idx}-${part}`} className={tokenClassName}>
        {part}
      </span>
    ) : (
      <span key={`${idx}-${part}`}>{part}</span>
    ),
  )
}
