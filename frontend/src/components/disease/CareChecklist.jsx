import { useState } from 'react'
import { flattenCareChecklistKeys } from '../../data/careChecklist'

function summarizeStep(text, maxChars = 92) {
  const clean = (text || '').trim()
  if (clean.length <= maxChars) {
    return { summary: clean, isTruncated: false }
  }
  const clipped = clean.slice(0, maxChars)
  const breakIdx = clipped.lastIndexOf(' ')
  const shortText = (breakIdx > 44 ? clipped.slice(0, breakIdx) : clipped).trimEnd()
  return { summary: `${shortText}…`, isTruncated: true }
}

export default function CareChecklist({
  buckets,
  checkedMap,
  labels,
  isHealthy = false,
  isDemoPreview,
  saveError,
  onToggleItem,
}) {
  const [expandedKeys, setExpandedKeys] = useState({})
  const allKeys = flattenCareChecklistKeys(buckets)
  const totalCount = allKeys.length
  const completedCount = allKeys.filter((k) => Boolean(checkedMap[k])).length
  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  if (totalCount === 0) return null

  const toggleExpand = (itemKey) => {
    setExpandedKeys((prev) => ({ ...prev, [itemKey]: !prev[itemKey] }))
  }

  const heading = isHealthy
    ? labels.routineChecklistHeading
    : labels.checklistHeading
  const subheading = isHealthy
    ? labels.routineChecklistSub
    : labels.checklistSub
  const bucketLabels = isHealthy
    ? labels.healthyChecklistBuckets
    : labels.checklistBuckets

  const groups = [
    { id: 'immediate', title: bucketLabels.immediate, items: buckets.immediate },
    { id: 'today', title: bucketLabels.today, items: buckets.today },
    { id: 'thisWeek', title: bucketLabels.thisWeek, items: buckets.thisWeek },
  ].filter((g) => g.items.length > 0)

  return (
    <section className="checklist-card" aria-label={heading}>
      <div className="checklist-card__header">
        <div>
          <h3>{heading}</h3>
          <p>{subheading}</p>
        </div>

        <div className="checklist-progress">
          <span className="checklist-progress__text">
            {labels.checklistProgress(completedCount, totalCount)}
          </span>
          <div className="checklist-progress__track" aria-hidden="true">
            <div
              className="checklist-progress__fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {isDemoPreview && (
        <p className="checklist-card__demo-note">{labels.checklistDemoNote}</p>
      )}

      {saveError && (
        <p className="checklist-card__error" role="alert">
          {saveError}
        </p>
      )}

      <div className="checklist-buckets">
        {groups.map((group) => (
          <div key={group.id} className="checklist-bucket">
            <div className="checklist-bucket__head">
              <h4 className={`checklist-bucket__title checklist-bucket__title--${group.id}`}>
                {group.title}
              </h4>
              <span className="checklist-bucket__count">{group.items.length}</span>
            </div>
            <ul className="checklist-items">
              {group.items.map((item) => {
                const isChecked = Boolean(checkedMap[item.key])
                const isExpanded = Boolean(expandedKeys[item.key])
                const { summary, isTruncated } = summarizeStep(item.text)
                return (
                  <li
                    key={item.key}
                    className={`checklist-item ${
                      isChecked ? 'checklist-item--done' : ''
                    }`}
                  >
                    <label className="checklist-item__label">
                      <input
                        type="checkbox"
                        className="checklist-item__checkbox"
                        checked={isChecked}
                        onChange={(e) => onToggleItem(item.key, e.target.checked)}
                      />
                      <span className="checklist-item__text">
                        {isExpanded || !isTruncated ? item.text : summary}
                      </span>
                    </label>
                    {isTruncated && (
                      <button
                        type="button"
                        className="checklist-item__details-btn"
                        onClick={() => toggleExpand(item.key)}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded
                          ? labels.checklistHideDetails
                          : labels.checklistShowDetails}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
