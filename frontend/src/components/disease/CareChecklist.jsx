import { useState } from 'react'
import { flattenCareChecklistKeys } from '../../data/careChecklist'
import {
  ArrowLeftIcon,
  CheckDotIcon,
  ChevronDownIcon,
  PrinterIcon,
} from '../Icons'

export default function CareChecklist({
  buckets,
  checkedMap,
  labels,
  isHealthy = false,
  isDemoPreview,
  saveError,
  onToggleItem,
  onBulkToggleItems,
  onBackToPrevention,
  onDownloadPdf,
  showDownloadPdf = false,
  isTranslating = false,
}) {
  const [filterMode, setFilterMode] = useState('all')
  const [collapsedGroups, setCollapsedGroups] = useState({})
  const [confirmReset, setConfirmReset] = useState(false)

  const allKeys = flattenCareChecklistKeys(buckets)
  const totalCount = allKeys.length
  const completedCount = allKeys.filter((k) => Boolean(checkedMap[k])).length
  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  if (totalCount === 0) return null

  const heading = isHealthy
    ? labels.routineChecklistHeading
    : labels.checklistHeading
  const subheading = isHealthy
    ? labels.routineChecklistSub
    : labels.checklistSub
  const bucketLabels = isHealthy
    ? labels.healthyChecklistBuckets
    : labels.checklistBuckets
  const filtersCopy = labels.checklistFilters || {}

  const groups = [
    { id: 'immediate', title: bucketLabels.immediate, items: buckets.immediate },
    { id: 'today', title: bucketLabels.today, items: buckets.today },
    { id: 'thisWeek', title: bucketLabels.thisWeek, items: buckets.thisWeek },
  ].filter((g) => g.items.length > 0)

  const visibleGroups = groups
    .map((group) => {
      const groupDone = group.items.filter((i) => Boolean(checkedMap[i.key])).length
      const visibleItems = group.items.filter((item) => {
        const done = Boolean(checkedMap[item.key])
        if (filterMode === 'todo') return !done
        if (filterMode === 'done') return done
        return true
      })
      return {
        ...group,
        groupDone,
        groupTotal: group.items.length,
        isGroupComplete: groupDone === group.items.length,
        visibleItems,
      }
    })
    .filter((group) => group.visibleItems.length > 0)

  const toggleGroupCollapse = (groupId) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }))
  }

  const handleGroupBulk = (group, nextChecked) => {
    const changes = {}
    group.items.forEach((item) => {
      if (Boolean(checkedMap[item.key]) !== nextChecked) {
        changes[item.key] = nextChecked
      }
    })
    if (Object.keys(changes).length > 0) {
      onBulkToggleItems?.(changes)
    }
  }

  const handleConfirmResetAll = () => {
    const changes = {}
    allKeys.forEach((key) => {
      if (checkedMap[key]) {
        changes[key] = false
      }
    })
    setConfirmReset(false)
    if (Object.keys(changes).length > 0) {
      onBulkToggleItems?.(changes)
    }
  }

  return (
    <section className="checklist-card" aria-label={heading}>
      <div className="checklist-progress-strip">
        <div className="checklist-progress-strip__left">
          <div className="checklist-progress-strip__title-row">
            <h3>{heading}</h3>
            <span className="checklist-pct-pill">{progressPct}%</span>
          </div>
          <p className="checklist-progress-strip__sub">{subheading}</p>

          <div className="checklist-meter-row">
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

        <div className="checklist-progress-strip__controls">
          <div
            className="checklist-filter-pills"
            role="group"
            aria-label={heading}
          >
            {[
              { id: 'all', label: filtersCopy.all || 'All' },
              { id: 'todo', label: filtersCopy.todo || 'To Do' },
              { id: 'done', label: filtersCopy.done || 'Done' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                className={`checklist-filter-pill ${
                  filterMode === pill.id ? 'is-active' : ''
                }`}
                onClick={() => setFilterMode(pill.id)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {!confirmReset ? (
            <button
              type="button"
              className="checklist-reset-btn"
              onClick={() => setConfirmReset(true)}
              disabled={completedCount === 0}
            >
              {labels.checklistReset}
            </button>
          ) : (
            <div className="checklist-reset-confirm" role="group">
              <span>{labels.checklistResetPrompt}</span>
              <button
                type="button"
                className="checklist-reset-confirm__yes"
                onClick={handleConfirmResetAll}
              >
                {labels.checklistResetConfirm}
              </button>
              <button
                type="button"
                className="checklist-reset-confirm__no"
                onClick={() => setConfirmReset(false)}
              >
                {labels.checklistResetCancel}
              </button>
            </div>
          )}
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

      {visibleGroups.length === 0 ? (
        <div className="checklist-empty-state" role="status">
          <strong>
            {filterMode === 'todo'
              ? labels.checklistEmptyTodo
              : labels.checklistEmptyDone}
          </strong>
          <p>
            {filterMode === 'todo'
              ? labels.checklistEmptyTodoSub
              : labels.checklistEmptyDoneSub}
          </p>
        </div>
      ) : (
        <div className="checklist-groups-stack">
          {visibleGroups.map((group) => {
            const isCollapsed = Boolean(collapsedGroups[group.id])
            return (
              <div
                key={group.id}
                className={`checklist-group checklist-group--${group.id}`}
              >
                <div className="checklist-group__head">
                  <button
                    type="button"
                    className="checklist-group__toggle"
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleGroupCollapse(group.id)}
                  >
                    <span
                      className={`checklist-group__dot checklist-group__dot--${group.id}`}
                      aria-hidden="true"
                    />
                    <span className="checklist-group__title">{group.title}</span>
                    <span className="checklist-group__mini-pill">
                      {group.groupDone} / {group.groupTotal}
                    </span>
                    {group.isGroupComplete && (
                      <span className="checklist-group__done-badge">
                        {labels.checklistGroupDoneBadge}
                      </span>
                    )}
                    <span
                      className={`checklist-group__chevron ${
                        isCollapsed ? 'is-collapsed' : ''
                      }`}
                      aria-hidden="true"
                    >
                      <ChevronDownIcon size={16} />
                    </span>
                  </button>

                  <div className="checklist-group__actions">
                    {!group.isGroupComplete ? (
                      <button
                        type="button"
                        className="checklist-group__action-btn"
                        onClick={() => handleGroupBulk(group, true)}
                      >
                        {labels.checklistMarkAll}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="checklist-group__action-btn checklist-group__action-btn--muted"
                        onClick={() => handleGroupBulk(group, false)}
                      >
                        {labels.checklistClearGroup}
                      </button>
                    )}
                  </div>
                </div>

                {!isCollapsed && (
                  <ul className="checklist-items-grid">
                    {group.visibleItems.map((item) => {
                      const isChecked = Boolean(checkedMap[item.key])
                      return (
                        <li
                          key={item.key}
                          className={`checklist-item-card ${
                            isChecked ? 'checklist-item-card--done' : ''
                          }`}
                        >
                          <label className="checklist-item-card__label">
                            <input
                              type="checkbox"
                              className="checklist-item-card__input"
                              checked={isChecked}
                              onChange={(e) =>
                                onToggleItem(item.key, e.target.checked)
                              }
                            />
                            <span
                              className="checklist-checkbox-ui"
                              aria-hidden="true"
                            >
                              {isChecked && <CheckDotIcon size={14} />}
                            </span>
                            <span className="checklist-item-card__text">
                              {item.text}
                            </span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      )}

      <nav
        className="overview-next-bar checklist-next-bar"
        aria-label={labels.checklistNextAria}
      >
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onBackToPrevention}
        >
          <ArrowLeftIcon size={16} />
          <span>{labels.checklistBackToPreventionBtn}</span>
        </button>

        {showDownloadPdf && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onDownloadPdf}
            disabled={isTranslating}
          >
            <PrinterIcon size={16} />
            <span>{labels.downloadPdf}</span>
          </button>
        )}
      </nav>
    </section>
  )
}
