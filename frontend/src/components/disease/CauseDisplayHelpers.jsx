import { splitCauseMetricTokens } from '../../utils/symptomFormatters'
import { DropletIcon, LeafIcon, ScissorsIcon, WindIcon } from '../Icons'

export function CauseKindIcon({ kind, size = 15, dotClassName = '' }) {
  if (kind === 'scissors') return <ScissorsIcon size={size} />
  if (kind === 'debris') return <LeafIcon size={size} />
  if (kind === 'wind') return <WindIcon size={size} />
  if (kind === 'droplet') return <DropletIcon size={size} />
  return <span className={dotClassName} aria-hidden="true" />
}

export function HighlightedCauseText({
  text,
  tokenClassName = 'cause-metric-token',
}) {
  const parts = splitCauseMetricTokens(text)
  return parts.map((part) =>
    part.isMetric ? (
      <span key={part.key} className={tokenClassName}>
        {part.text}
      </span>
    ) : (
      <span key={part.key}>{part.text}</span>
    ),
  )
}
