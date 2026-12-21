import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CompareScansModal from '../components/history/CompareScansModal'
import {
  AlertTriangleIcon,
  CheckDotIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  ClockHistoryIcon,
  CloseIcon,
  DownloadIcon,
  GitCompareIcon,
  LeafIcon,
  PencilIcon,
  PinIcon,
  SearchIcon,
  TrashIcon,
} from '../components/Icons'
import { useLanguage } from '../context/useLanguage'
import { getLocaleForLanguage } from '../i18n'
import {
  bulkDeleteScans,
  compareSavedScans,
  deleteSavedScan,
  deleteSavedScanKeepalive,
  fetchScanHistory,
  updateScanMetadata,
} from '../services/diseaseApi'
import './HistoryPage.css'

const PAGE_BATCH_SIZE = 12
const UNDO_TIMEOUT_MS = 5000

function formatHistoryDate(isoStr, locale) {
  if (!isoStr) return ''
  try {
    const dt = new Date(isoStr)
    if (Number.isNaN(dt.getTime())) return isoStr
    return dt.toLocaleString(locale || undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return isoStr
  }
}

function toLocalYmd(dt) {
  const yyyy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function resolveDateRangeFromPreset(preset, customFrom, customTo) {
  const now = new Date()
  const today = toLocalYmd(now)
  if (preset === 'today') {
    return { dateFrom: today, dateTo: today }
  }
  if (preset === 'last7') {
    const start = new Date(now)
    start.setDate(start.getDate() - 6)
    return { dateFrom: toLocalYmd(start), dateTo: today }
  }
  if (preset === 'last30') {
    const start = new Date(now)
    start.setDate(start.getDate() - 29)
    return { dateFrom: toLocalYmd(start), dateTo: today }
  }
  if (preset === 'custom') {
    return { dateFrom: customFrom || '', dateTo: customTo || '' }
  }
  return { dateFrom: '', dateTo: '' }
}

function getDateGroupKey(isoStr) {
  if (!isoStr) return 'earlier'
  const dt = new Date(isoStr)
  if (Number.isNaN(dt.getTime())) return 'earlier'
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const scanStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate())
  const diffDays = Math.round((todayStart.getTime() - scanStart.getTime()) / 86400000)
  if (diffDays <= 0) return 'today'
  if (diffDays === 1) return 'yesterday'
  if (diffDays >= 2 && diffDays <= 6) return 'thisWeek'
  return 'earlier'
}

function severityRankValue(scan) {
  if (scan.is_inconclusive) return 1
  if (scan.is_healthy) return 0
  const s = (scan.severity || '').trim().toLowerCase()
  if ((s.includes('high') && !s.includes('moderate')) || s.includes('severe') || s.includes('critical')) {
    return 4
  }
  if (s.includes('moderate') || s.includes('medium')) return 3
  if (s.includes('low')) return 2
  return 1
}

function sortScansByMode(list, sortMode) {
  const copy = [...list]
  copy.sort((a, b) => {
    if (sortMode === 'oldest') {
      return (a.created_at || '').localeCompare(b.created_at || '')
    }
    if (sortMode === 'severity') {
      const diff = severityRankValue(b) - severityRankValue(a)
      if (diff !== 0) return diff
    }
    return (b.created_at || '').localeCompare(a.created_at || '')
  })
  return copy
}

function resolveStatusBadgeClass(scan) {
  if (scan.is_inconclusive || scan.visual_certainty === 'ambiguous') {
    return 'scan-status--inconclusive'
  }
  if (scan.is_healthy) {
    return 'scan-status--healthy'
  }
  const s = (scan.severity || '').trim().toLowerCase()
  if (s.includes('moderate') || s.includes('medium')) {
    return 'scan-status--moderate'
  }
  if (s.includes('low')) {
    return 'scan-status--low'
  }
  return 'scan-status--detected'
}

function sanitizeCsvCell(raw) {
  let str = raw == null ? '' : String(raw)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export default function HistoryPage() {
  const { language, t, translateError } = useLanguage()
  const locale = getLocaleForLanguage(language)
  const navigate = useNavigate()

  // Filter & sort states
  const [flowerFilter, setFlowerFilter] = useState('all')
  const [resultTypeFilter, setResultTypeFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [datePreset, setDatePreset] = useState('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')

  // Data states
  const [scans, setScans] = useState([])
  const [stats, setStats] = useState({
    total: 0,
    healthy_count: 0,
    diseased_count: 0,
    inconclusive_count: 0,
    top_condition: null,
    active_checklist_count: 0,
    missing_photo_count: 0,
  })
  const [filteredCount, setFilteredCount] = useState(0)
  const [loadedQueryKey, setLoadedQueryKey] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const [errorInfo, setErrorInfo] = useState(null)

  // Pagination
  const [visibleUnpinnedLimit, setVisibleUnpinnedLimit] = useState(PAGE_BATCH_SIZE)

  // Compare workflow
  const [compareMode, setCompareMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [isComparing, setIsComparing] = useState(false)
  const [comparisonData, setComparisonData] = useState(null)
  const [compareError, setCompareError] = useState('')
  const [isCompareOpen, setIsCompareOpen] = useState(false)

  // Manage / Bulk Select workflow
  const [manageMode, setManageMode] = useState(false)
  const [manageSelectedIds, setManageSelectedIds] = useState([])
  const [confirmSelectedBulk, setConfirmSelectedBulk] = useState(false)
  const [isBulkBusy, setIsBulkBusy] = useState(false)

  // Clear History popover workflow
  const [clearMenuOpen, setClearMenuOpen] = useState(false)
  const [pendingClearMode, setPendingClearMode] = useState(null)
  const clearPopoverRef = useRef(null)

  // Inline label editing & pinning
  const [editingLabelId, setEditingLabelId] = useState(null)
  const [labelDraft, setLabelDraft] = useState('')
  const [savingLabelId, setSavingLabelId] = useState(null)
  const [pinBusyId, setPinBusyId] = useState(null)

  // 5-second Undo Delete Toast
  const pendingDeletesRef = useRef(new Map())
  const [undoToast, setUndoToast] = useState(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
    }, 220)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const { dateFrom: effectiveDateFrom, dateTo: effectiveDateTo } = useMemo(
    () => resolveDateRangeFromPreset(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo],
  )

  const currentQueryKey = `${flowerFilter}|${resultTypeFilter}|${severityFilter}|${debouncedQuery}|${effectiveDateFrom}|${effectiveDateTo}|${sortOrder}|${reloadTick}`
  const isInitialLoading = loadedQueryKey === ''
  const isRefreshing = loadedQueryKey !== '' && loadedQueryKey !== currentQueryKey

  useEffect(() => {
    let active = true
    fetchScanHistory({
      flower: flowerFilter,
      resultType: resultTypeFilter,
      severity: severityFilter,
      q: debouncedQuery,
      dateFrom: effectiveDateFrom,
      dateTo: effectiveDateTo,
      sort: sortOrder,
      limit: 200,
    })
      .then((data) => {
        if (!active) return
        const pendingMap = pendingDeletesRef.current
        const list = (data.scans || []).filter((s) => !pendingMap.has(s.report_id))
        setScans(list)
        if (data.stats) setStats(data.stats)
        setFilteredCount(
          typeof data.filtered_count === 'number'
            ? Math.max(0, data.filtered_count - pendingMap.size)
            : list.length,
        )
        setErrorInfo(null)
        setLoadedQueryKey(currentQueryKey)
      })
      .catch((err) => {
        if (!active) return
        setErrorInfo({
          code: err.code || 'HISTORY_LOAD_ERROR',
          message: err.message,
        })
        setLoadedQueryKey(currentQueryKey)
      })
    return () => {
      active = false
    }
  }, [
    flowerFilter,
    resultTypeFilter,
    severityFilter,
    debouncedQuery,
    effectiveDateFrom,
    effectiveDateTo,
    sortOrder,
    reloadTick,
    currentQueryKey,
  ])

  const flushAllPendingDeletesKeepalive = useCallback(() => {
    const entries = Array.from(pendingDeletesRef.current.entries())
    pendingDeletesRef.current.clear()
    for (const [id, entry] of entries) {
      window.clearTimeout(entry.timerId)
      deleteSavedScanKeepalive(id)
    }
  }, [])

  useEffect(() => {
    const handleBeforeUnload = () => {
      flushAllPendingDeletesKeepalive()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      flushAllPendingDeletesKeepalive()
    }
  }, [flushAllPendingDeletesKeepalive])

  useEffect(() => {
    if (!clearMenuOpen) return undefined
    const handleOutside = (e) => {
      if (clearPopoverRef.current && !clearPopoverRef.current.contains(e.target)) {
        setClearMenuOpen(false)
        setPendingClearMode(null)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setClearMenuOpen(false)
        setPendingClearMode(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [clearMenuOpen])

  const hasActiveFilters = Boolean(
    flowerFilter !== 'all' ||
      resultTypeFilter !== 'all' ||
      severityFilter !== 'all' ||
      searchInput.trim() !== '' ||
      datePreset !== 'all' ||
      sortOrder !== 'newest',
  )

  const handleResetFilters = () => {
    setFlowerFilter('all')
    setResultTypeFilter('all')
    setSeverityFilter('all')
    setSearchInput('')
    setDebouncedQuery('')
    setDatePreset('all')
    setCustomFrom('')
    setCustomTo('')
    setSortOrder('newest')
    setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
  }

  const handleToggleCompareMode = () => {
    setCompareMode((prev) => {
      const next = !prev
      if (next) {
        setManageMode(false)
        setManageSelectedIds([])
        setConfirmSelectedBulk(false)
      }
      return next
    })
    setSelectedIds([])
  }

  const handleToggleManageMode = () => {
    setManageMode((prev) => {
      const next = !prev
      if (next) {
        setCompareMode(false)
        setSelectedIds([])
      }
      return next
    })
    setManageSelectedIds([])
    setConfirmSelectedBulk(false)
  }

  const handleSelectForCompare = (reportId) => {
    setSelectedIds((prev) => {
      if (prev.includes(reportId)) {
        return prev.filter((id) => id !== reportId)
      }
      if (prev.length >= 2) {
        return [prev[1], reportId]
      }
      return [...prev, reportId]
    })
  }

  const handleToggleManageSelect = (reportId) => {
    setConfirmSelectedBulk(false)
    setManageSelectedIds((prev) =>
      prev.includes(reportId)
        ? prev.filter((id) => id !== reportId)
        : [...prev, reportId],
    )
  }

  const handleRunCompare = async () => {
    if (selectedIds.length !== 2) return
    const first = scans.find((s) => s.report_id === selectedIds[0])
    const second = scans.find((s) => s.report_id === selectedIds[1])
    let fromId = selectedIds[0]
    let toId = selectedIds[1]
    if (first && second && first.created_at > second.created_at) {
      fromId = second.report_id
      toId = first.report_id
    }

    setIsCompareOpen(true)
    setIsComparing(true)
    setCompareError('')
    setComparisonData(null)
    try {
      const data = await compareSavedScans(fromId, toId)
      setComparisonData(data.comparison)
    } catch (err) {
      setCompareError(translateError(err))
    } finally {
      setIsComparing(false)
    }
  }

  const flushPendingDeletesAwaited = async () => {
    const entries = Array.from(pendingDeletesRef.current.entries())
    pendingDeletesRef.current.clear()
    setUndoToast(null)
    await Promise.all(
      entries.map(async ([id, entry]) => {
        window.clearTimeout(entry.timerId)
        try {
          await deleteSavedScan(id)
        } catch {
          // Handled on next refresh
        }
      }),
    )
  }

  const handleSingleDelete = (scan) => {
    if (editingLabelId === scan.report_id) {
      setEditingLabelId(null)
      setLabelDraft('')
    }

    // Flush any existing queued single deletes immediately before starting a fresh 5s toast
    if (pendingDeletesRef.current.size > 0) {
      const prevEntries = Array.from(pendingDeletesRef.current.entries())
      pendingDeletesRef.current.clear()
      for (const [prevId, prevEntry] of prevEntries) {
        window.clearTimeout(prevEntry.timerId)
        deleteSavedScan(prevId).catch(() => {})
      }
    }

    setScans((prev) => prev.filter((s) => s.report_id !== scan.report_id))
    setSelectedIds((prev) => prev.filter((id) => id !== scan.report_id))
    setManageSelectedIds((prev) => prev.filter((id) => id !== scan.report_id))

    const timerId = window.setTimeout(async () => {
      pendingDeletesRef.current.delete(scan.report_id)
      setUndoToast((cur) => (cur?.reportId === scan.report_id ? null : cur))
      try {
        await deleteSavedScan(scan.report_id)
        setReloadTick((n) => n + 1)
      } catch (err) {
        setScans((prev) => sortScansByMode([scan, ...prev], sortOrder))
        setErrorInfo({
          code: err.code || 'SCAN_DELETE_ERROR',
          message: err.message,
        })
      }
    }, UNDO_TIMEOUT_MS)

    pendingDeletesRef.current.set(scan.report_id, { scan, timerId })
    const toastTitle =
      scan.plant_label ||
      (scan.is_inconclusive ? t('history.needsLookBadge') : scan.condition_name)
    setUndoToast({ reportId: scan.report_id, label: toastTitle })
  }

  const handleUndoDelete = () => {
    if (!undoToast) return
    const entry = pendingDeletesRef.current.get(undoToast.reportId)
    if (entry) {
      window.clearTimeout(entry.timerId)
      pendingDeletesRef.current.delete(undoToast.reportId)
      setScans((prev) =>
        prev.some((s) => s.report_id === entry.scan.report_id)
          ? prev
          : sortScansByMode([entry.scan, ...prev], sortOrder),
      )
    }
    setUndoToast(null)
  }

  const handleTogglePin = async (scan) => {
    if (pinBusyId === scan.report_id) return
    const nextPinned = !scan.is_pinned
    setPinBusyId(scan.report_id)
    setErrorInfo(null)
    setScans((prev) =>
      prev.map((item) =>
        item.report_id === scan.report_id ? { ...item, is_pinned: nextPinned } : item,
      ),
    )
    try {
      const data = await updateScanMetadata(scan.report_id, { isPinned: nextPinned })
      if (data.scan) {
        setScans((prev) =>
          prev.map((item) => (item.report_id === scan.report_id ? data.scan : item)),
        )
      }
    } catch (err) {
      setScans((prev) =>
        prev.map((item) =>
          item.report_id === scan.report_id ? { ...item, is_pinned: !nextPinned } : item,
        ),
      )
      setErrorInfo({
        code: err.code || 'SCAN_UPDATE_ERROR',
        message: err.message,
      })
    } finally {
      setPinBusyId(null)
    }
  }

  const handleStartEditLabel = (scan) => {
    setEditingLabelId(scan.report_id)
    setLabelDraft(scan.plant_label || '')
  }

  const handleCancelEditLabel = () => {
    setEditingLabelId(null)
    setLabelDraft('')
  }

  const handleSavePlantLabel = async (e, scan) => {
    e.preventDefault()
    if (savingLabelId === scan.report_id) return
    const trimmed = labelDraft.trim().slice(0, 80)
    setSavingLabelId(scan.report_id)
    setErrorInfo(null)
    try {
      const data = await updateScanMetadata(scan.report_id, { plantLabel: trimmed })
      if (data.scan) {
        setScans((prev) =>
          prev.map((item) => (item.report_id === scan.report_id ? data.scan : item)),
        )
      }
      setEditingLabelId(null)
      setLabelDraft('')
    } catch (err) {
      setErrorInfo({
        code: err.code || 'SCAN_UPDATE_ERROR',
        message: err.message,
      })
    } finally {
      setSavingLabelId(null)
    }
  }

  const handleConfirmSelectedBulkDelete = async () => {
    if (manageSelectedIds.length === 0 || isBulkBusy) return
    setIsBulkBusy(true)
    setErrorInfo(null)
    try {
      await flushPendingDeletesAwaited()
      await bulkDeleteScans({ mode: 'ids', ids: manageSelectedIds })
      setManageSelectedIds([])
      setConfirmSelectedBulk(false)
      setManageMode(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      setErrorInfo({
        code: err.code || 'BULK_DELETE_ERROR',
        message: err.message,
      })
    } finally {
      setIsBulkBusy(false)
    }
  }

  const handleExecuteClearMode = async () => {
    if (!pendingClearMode || isBulkBusy) return
    setIsBulkBusy(true)
    setErrorInfo(null)
    try {
      await flushPendingDeletesAwaited()
      let payload
      if (pendingClearMode === 'filtered') {
        payload = {
          mode: 'filtered',
          flower: flowerFilter,
          result_type: resultTypeFilter,
          severity: severityFilter,
          q: debouncedQuery,
          date_from: effectiveDateFrom,
          date_to: effectiveDateTo,
        }
      } else if (pendingClearMode === 'missing_photo') {
        payload = { mode: 'missing_photo' }
      } else if (pendingClearMode === 'older_than_days') {
        payload = { mode: 'older_than_days', days: 30 }
      } else if (pendingClearMode === 'all') {
        payload = { mode: 'all', confirm: true }
      }
      if (payload) {
        await bulkDeleteScans(payload)
      }
      setPendingClearMode(null)
      setClearMenuOpen(false)
      setManageSelectedIds([])
      setSelectedIds([])
      setReloadTick((n) => n + 1)
    } catch (err) {
      setErrorInfo({
        code: err.code || 'BULK_DELETE_ERROR',
        message: err.message,
      })
    } finally {
      setIsBulkBusy(false)
    }
  }

  const handleExportCsv = () => {
    if (scans.length === 0) return
    const hdrs = t('history.csvHeaders')
    const headerRow = [
      hdrs.date,
      hdrs.plantLabel,
      hdrs.flower,
      hdrs.condition,
      hdrs.resultType,
      hdrs.severity,
      hdrs.checklistDone,
      hdrs.checklistTotal,
      hdrs.pinned,
      hdrs.hasPhoto,
    ]
      .map(sanitizeCsvCell)
      .join(',')

    const rows = scans.map((scan) => {
      const flowerKey = (scan.flower || '').trim().toLowerCase()
      const flowerName = flowerKey ? t(`flowers.${flowerKey}.name`) : scan.flower || ''
      const resultTypeLabel = scan.is_inconclusive
        ? t('history.resultTypeInconclusive')
        : scan.is_healthy
          ? t('history.resultTypeHealthy')
          : t('history.resultTypeDiseased')
      const condName = scan.is_inconclusive
        ? t('history.needsLookBadge')
        : scan.condition_name || ''
      const sevLabel = scan.is_inconclusive
        ? t('history.needsLookBadge')
        : scan.is_healthy
          ? t('history.healthyBadge')
          : scan.severity || ''

      return [
        formatHistoryDate(scan.created_at, locale),
        scan.plant_label || '',
        flowerName,
        condName,
        resultTypeLabel,
        sevLabel,
        scan.checklist_done ?? 0,
        scan.checklist_total ?? 0,
        scan.is_pinned ? t('history.csvBoolYes') : t('history.csvBoolNo'),
        scan.has_photo || scan.has_thumbnail
          ? t('history.csvBoolYes')
          : t('history.csvBoolNo'),
      ]
        .map(sanitizeCsvCell)
        .join(',')
    })

    const csvText = `\uFEFF${[headerRow, ...rows].join('\r\n')}`
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `floricare-scans-${toLocalYmd(new Date())}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const handleOpenReport = (scan) => {
    const flowerSlug = (scan.flower || 'rose').trim().toLowerCase()
    navigate(
      `/flower/${encodeURIComponent(flowerSlug)}/disease-detection?reportId=${encodeURIComponent(scan.report_id)}`,
    )
  }

  const handleGoSelectFlower = () => {
    navigate('/', { state: { scrollTo: 'choose-flower' } })
  }

  const { pinnedScans, visibleUnpinned, remainingUnpinned, visibleAllIds } =
    useMemo(() => {
      const pinned = scans.filter((s) => s.is_pinned)
      const unpinned = scans.filter((s) => !s.is_pinned)
      const shownUnpinned = unpinned.slice(0, visibleUnpinnedLimit)
      const remaining = Math.max(0, unpinned.length - shownUnpinned.length)
      const visIds = [...pinned, ...shownUnpinned].map((s) => s.report_id)
      return {
        pinnedScans: pinned,
        visibleUnpinned: shownUnpinned,
        remainingUnpinned: remaining,
        visibleAllIds: visIds,
      }
    }, [scans, visibleUnpinnedLimit])

  const unpinnedDateGroups = useMemo(() => {
    if (sortOrder === 'severity') {
      return visibleUnpinned.length > 0
        ? [{ key: 'flat', title: null, items: visibleUnpinned }]
        : []
    }
    const buckets = { today: [], yesterday: [], thisWeek: [], earlier: [] }
    for (const item of visibleUnpinned) {
      buckets[getDateGroupKey(item.created_at)].push(item)
    }
    const order =
      sortOrder === 'oldest'
        ? ['earlier', 'thisWeek', 'yesterday', 'today']
        : ['today', 'yesterday', 'thisWeek', 'earlier']
    const titles = {
      today: t('history.groupToday'),
      yesterday: t('history.groupYesterday'),
      thisWeek: t('history.groupThisWeek'),
      earlier: t('history.groupEarlier'),
    }
    return order
      .filter((k) => buckets[k].length > 0)
      .map((k) => ({ key: k, title: titles[k], items: buckets[k] }))
  }, [visibleUnpinned, sortOrder, t])

  const allVisibleSelected =
    visibleAllIds.length > 0 &&
    visibleAllIds.every((id) => manageSelectedIds.includes(id))

  const handleSelectVisibleToggle = () => {
    setConfirmSelectedBulk(false)
    if (allVisibleSelected) {
      setManageSelectedIds([])
    } else {
      setManageSelectedIds(visibleAllIds)
    }
  }

  const renderScanCard = (scan) => {
    const flowerKey = (scan.flower || '').trim().toLowerCase()
    const flowerDisplay = flowerKey ? t(`flowers.${flowerKey}.name`) : scan.flower
    const compareIdx = selectedIds.indexOf(scan.report_id)
    const isCompareSelected = compareIdx !== -1
    const isManageChecked = manageSelectedIds.includes(scan.report_id)
    const isEditingLabel = editingLabelId === scan.report_id

    let statusBadgeLabel = scan.severity
    if (scan.is_inconclusive) {
      statusBadgeLabel = t('history.needsLookBadge')
    } else if (scan.is_healthy) {
      statusBadgeLabel = t('history.healthyBadge')
    } else if (scan.visual_certainty === 'ambiguous') {
      statusBadgeLabel = t('history.verifySignsBadge')
    }
    const statusBadgeClass = resolveStatusBadgeClass(scan)

    return (
      <article
        key={scan.report_id}
        className={`scan-card ${isCompareSelected || isManageChecked ? 'is-selected' : ''} ${
          scan.is_pinned ? 'is-pinned' : ''
        }`}
      >
        <div className="scan-card__media">
          {scan.thumbnail_url ? (
            <img
              src={scan.thumbnail_url}
              alt={t('uploadPanel.previewAlt', flowerDisplay)}
              className="scan-card__img"
              loading="lazy"
            />
          ) : (
            <div className="scan-card__placeholder">
              <LeafIcon size={24} />
              <span>{t('history.noPhotoSaved')}</span>
            </div>
          )}

          <div className="scan-card__media-topleft">
            {manageMode && (
              <label className="scan-card__manage-check">
                <input
                  type="checkbox"
                  checked={isManageChecked}
                  onChange={() => handleToggleManageSelect(scan.report_id)}
                  aria-label={scan.plant_label || scan.condition_name}
                />
              </label>
            )}
            <span className="scan-card__flower-pill">{flowerDisplay}</span>
          </div>

          <button
            type="button"
            className={`scan-card__pin-btn ${scan.is_pinned ? 'is-pinned' : ''}`}
            aria-pressed={Boolean(scan.is_pinned)}
            aria-label={scan.is_pinned ? t('history.unpinAria') : t('history.pinAria')}
            title={scan.is_pinned ? t('history.unpinAria') : t('history.pinAria')}
            disabled={pinBusyId === scan.report_id}
            onClick={() => handleTogglePin(scan)}
          >
            <PinIcon size={14} filled={Boolean(scan.is_pinned)} />
          </button>

          {compareMode && (
            <button
              type="button"
              className={`scan-card__pick-btn ${isCompareSelected ? 'is-selected' : ''}`}
              aria-pressed={isCompareSelected}
              onClick={() => handleSelectForCompare(scan.report_id)}
            >
              <CheckDotIcon size={14} />
              <span>
                {isCompareSelected
                  ? compareIdx === 0
                    ? t('history.selectedSlotA')
                    : t('history.selectedSlotB')
                  : t('history.selectForCompare')}
              </span>
            </button>
          )}
        </div>

        <div className="scan-card__body">
          <div className="scan-card__top-row">
            <div className="scan-card__badges">
              <span className={`scan-status ${statusBadgeClass}`}>{statusBadgeLabel}</span>
              {scan.is_duplicate && (
                <span className="scan-duplicate-badge">{t('history.duplicateBadge')}</span>
              )}
            </div>
            <span className="scan-card__date">
              {formatHistoryDate(scan.created_at, locale)}
            </span>
          </div>

          <h2 className="scan-card__title">
            {scan.is_inconclusive ? t('history.needsLookBadge') : scan.condition_name}
          </h2>

          {isEditingLabel ? (
            <form
              className="scan-card__label-form"
              onSubmit={(e) => handleSavePlantLabel(e, scan)}
            >
              <input
                type="text"
                className="scan-card__label-input"
                maxLength={80}
                autoFocus
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') handleCancelEditLabel()
                }}
                placeholder={t('history.plantLabelPlaceholder')}
                disabled={savingLabelId === scan.report_id}
              />
              <button
                type="submit"
                className="scan-card__label-save"
                disabled={savingLabelId === scan.report_id}
              >
                {t('history.saveLabelBtn')}
              </button>
              <button
                type="button"
                className="scan-card__label-cancel"
                aria-label={t('history.deleteCancelBtn')}
                disabled={savingLabelId === scan.report_id}
                onClick={handleCancelEditLabel}
              >
                <CloseIcon size={13} />
              </button>
            </form>
          ) : (
            <div className="scan-card__label-row">
              {scan.plant_label ? (
                <>
                  <span className="scan-card__label-chip">{scan.plant_label}</span>
                  <button
                    type="button"
                    className="scan-card__label-edit"
                    aria-label={t('history.editPlantLabelAria')}
                    title={t('history.editPlantLabelAria')}
                    onClick={() => handleStartEditLabel(scan)}
                  >
                    <PencilIcon size={12} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="scan-card__label-add"
                  onClick={() => handleStartEditLabel(scan)}
                >
                  <PencilIcon size={12} />
                  <span>{t('history.addPlantLabelBtn')}</span>
                </button>
              )}
            </div>
          )}

          {scan.observed_summary && (
            <p className="scan-card__summary">{scan.observed_summary}</p>
          )}

          {!scan.is_inconclusive &&
            (scan.checklist_total > 0 || scan.treatment_logs_count > 0) && (
              <div className="scan-card__stats">
                {scan.checklist_total > 0 && (
                  <span className="scan-stat-chip">
                    {t('history.checklistStatLabel')}:{' '}
                    <strong>
                      {scan.checklist_done}/{scan.checklist_total}
                    </strong>
                  </span>
                )}
                {scan.treatment_logs_count > 0 && (
                  <span className="scan-stat-chip">
                    {t('history.actionsStatLabel')}:{' '}
                    <strong>{scan.treatment_logs_count}</strong>
                  </span>
                )}
              </div>
            )}
        </div>

        <div className="scan-card__foot">
          <button
            type="button"
            className="btn btn-primary scan-card__open-btn"
            onClick={() => handleOpenReport(scan)}
          >
            {t('history.openReportBtn')}
          </button>

          <button
            type="button"
            className="scan-card__del-btn"
            aria-label={t('history.deleteBtn')}
            onClick={() => handleSingleDelete(scan)}
          >
            <TrashIcon size={15} />
            <span>{t('history.deleteBtn')}</span>
          </button>
        </div>
      </article>
    )
  }

  return (
    <main className="history-page screen-only">
      <div className="container">
        <header className="history-header">
          <span className="section-eyebrow">
            <ClockHistoryIcon size={15} />
            <span>{t('history.eyebrow')}</span>
          </span>
          <h1 className="section-heading">{t('history.title')}</h1>
          <p className="section-subtitle">{t('history.subtitle')}</p>
        </header>

        {/* 1. Compact 4-Card Stats Strip */}
        <section className="history-stats-grid" aria-label={t('history.title')}>
          <div className="history-stat-card">
            <span className="history-stat-card__label">{t('history.statsTotal')}</span>
            <strong className="history-stat-card__value">{stats.total}</strong>
          </div>

          <div className="history-stat-card">
            <span className="history-stat-card__label">
              {t('history.statsHealthyIssuesHeading')}
            </span>
            <div className="history-stat-card__split">
              <button
                type="button"
                className={`history-stat-pill history-stat-pill--healthy ${
                  resultTypeFilter === 'healthy' ? 'is-active' : ''
                }`}
                onClick={() => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setResultTypeFilter((prev) => (prev === 'healthy' ? 'all' : 'healthy'))
                }}
              >
                <strong>{stats.healthy_count}</strong>{' '}
                <span>{t('history.statsHealthy')}</span>
              </button>
              <button
                type="button"
                className={`history-stat-pill history-stat-pill--issue ${
                  resultTypeFilter === 'diseased' ? 'is-active' : ''
                }`}
                onClick={() => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setResultTypeFilter((prev) => (prev === 'diseased' ? 'all' : 'diseased'))
                }}
              >
                <strong>{stats.diseased_count}</strong>{' '}
                <span>{t('history.statsActiveIssues')}</span>
              </button>
            </div>
          </div>

          <div className="history-stat-card">
            <span className="history-stat-card__label">{t('history.statsTopCondition')}</span>
            <strong className="history-stat-card__value history-stat-card__value--text">
              {stats.top_condition || '—'}
            </strong>
          </div>

          <div className="history-stat-card">
            <span className="history-stat-card__label">
              {t('history.statsActiveChecklists')}
            </span>
            <strong className="history-stat-card__value">{stats.active_checklist_count}</strong>
          </div>
        </section>

        {/* 2. Search, Filter & Action Toolbars */}
        <section className="history-controls-card">
          <div className="history-search-row">
            <div className="history-search-box">
              <SearchIcon size={16} />
              <input
                type="text"
                className="history-search-input"
                value={searchInput}
                onChange={(e) => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setSearchInput(e.target.value)
                }}
                placeholder={t('history.searchPlaceholder')}
                aria-label={t('history.searchPlaceholder')}
              />
              {searchInput && (
                <button
                  type="button"
                  className="history-search-clear"
                  aria-label={t('history.clearSearchAria')}
                  onClick={() => {
                    setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                    setSearchInput('')
                    setDebouncedQuery('')
                  }}
                >
                  <CloseIcon size={14} />
                </button>
              )}
            </div>

            <div className="history-filters" role="group" aria-label={t('history.title')}>
              {[
                { id: 'all', label: t('history.filterAll') },
                { id: 'rose', label: t('history.filterRose') },
                { id: 'gerbera', label: t('history.filterGerbera') },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`history-filter-pill ${
                    flowerFilter === opt.id ? 'is-active' : ''
                  }`}
                  aria-pressed={flowerFilter === opt.id}
                  onClick={() => {
                    setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                    setFlowerFilter(opt.id)
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="history-select-row">
            <label className="history-select-field">
              <span>{t('history.resultTypeLabel')}</span>
              <select
                value={resultTypeFilter}
                onChange={(e) => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setResultTypeFilter(e.target.value)
                }}
              >
                <option value="all">{t('history.resultTypeAll')}</option>
                <option value="healthy">{t('history.resultTypeHealthy')}</option>
                <option value="diseased">{t('history.resultTypeDiseased')}</option>
                <option value="inconclusive">{t('history.resultTypeInconclusive')}</option>
              </select>
            </label>

            <label className="history-select-field">
              <span>{t('history.severityFilterLabel')}</span>
              <select
                value={severityFilter}
                onChange={(e) => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setSeverityFilter(e.target.value)
                }}
              >
                <option value="all">{t('history.severityAll')}</option>
                <option value="high">{t('history.severityHigh')}</option>
                <option value="moderate">{t('history.severityModerate')}</option>
                <option value="low">{t('history.severityLow')}</option>
              </select>
            </label>

            <label className="history-select-field">
              <span>{t('history.datePresetLabel')}</span>
              <select
                value={datePreset}
                onChange={(e) => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setDatePreset(e.target.value)
                }}
              >
                <option value="all">{t('history.dateAll')}</option>
                <option value="today">{t('history.dateToday')}</option>
                <option value="last7">{t('history.dateLast7')}</option>
                <option value="last30">{t('history.dateLast30')}</option>
                <option value="custom">{t('history.dateCustom')}</option>
              </select>
            </label>

            <label className="history-select-field">
              <span>{t('history.sortLabel')}</span>
              <select
                value={sortOrder}
                onChange={(e) => {
                  setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                  setSortOrder(e.target.value)
                }}
              >
                <option value="newest">{t('history.sortNewest')}</option>
                <option value="oldest">{t('history.sortOldest')}</option>
                <option value="severity">{t('history.sortSeverity')}</option>
              </select>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                className="history-reset-link"
                onClick={handleResetFilters}
              >
                {t('history.resetFilters')}
              </button>
            )}
          </div>

          {datePreset === 'custom' && (
            <div className="history-custom-dates">
              <label className="history-select-field">
                <span>{t('history.dateFromLabel')}</span>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => {
                    setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                    setCustomFrom(e.target.value)
                  }}
                />
              </label>
              <label className="history-select-field">
                <span>{t('history.dateToLabel')}</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => {
                    setVisibleUnpinnedLimit(PAGE_BATCH_SIZE)
                    setCustomTo(e.target.value)
                  }}
                />
              </label>
            </div>
          )}

          {/* 3. Action Row */}
          <div className="history-action-row">
            {scans.length >= 2 && (
              <button
                type="button"
                className={`btn ${compareMode ? 'btn-primary' : 'btn-secondary'} history-action-btn`}
                aria-pressed={compareMode}
                onClick={handleToggleCompareMode}
              >
                <GitCompareIcon size={15} />
                <span>
                  {compareMode ? t('history.compareExit') : t('history.compareToggle')}
                </span>
              </button>
            )}

            {scans.length > 0 && (
              <button
                type="button"
                className={`btn ${manageMode ? 'btn-primary' : 'btn-secondary'} history-action-btn`}
                aria-pressed={manageMode}
                onClick={handleToggleManageMode}
              >
                <CheckSquareIcon size={15} />
                <span>
                  {manageMode ? t('history.manageExit') : t('history.manageToggle')}
                </span>
              </button>
            )}

            {scans.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary history-action-btn"
                onClick={handleExportCsv}
              >
                <DownloadIcon size={15} />
                <span>{t('history.exportCsvBtn')}</span>
              </button>
            )}

            {stats.total > 0 && (
              <div className="history-clear-wrap" ref={clearPopoverRef}>
                <button
                  type="button"
                  className="history-clear-trigger"
                  aria-expanded={clearMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setClearMenuOpen((prev) => !prev)
                    setPendingClearMode(null)
                  }}
                >
                  <span>{t('history.clearHistoryBtn')}</span>
                  <ChevronDownIcon size={14} />
                </button>

                {clearMenuOpen && (
                  <div className="history-clear-popover" role="menu">
                    {!pendingClearMode ? (
                      <div className="history-clear-options">
                        <button
                          type="button"
                          role="menuitem"
                          className="history-clear-option"
                          disabled={!hasActiveFilters || filteredCount === 0}
                          onClick={() => setPendingClearMode('filtered')}
                        >
                          {t('history.clearFilteredOption', filteredCount)}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="history-clear-option"
                          disabled={stats.missing_photo_count === 0}
                          onClick={() => setPendingClearMode('missing_photo')}
                        >
                          {t('history.clearMissingPhotoOption', stats.missing_photo_count)}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="history-clear-option"
                          disabled={stats.total === 0}
                          onClick={() => setPendingClearMode('older_than_days')}
                        >
                          {t('history.clearOlder30Option')}
                        </button>
                        <div className="history-clear-divider" />
                        <button
                          type="button"
                          role="menuitem"
                          className="history-clear-option is-danger"
                          disabled={stats.total === 0}
                          onClick={() => setPendingClearMode('all')}
                        >
                          {t('history.clearAllOption')}
                        </button>
                      </div>
                    ) : (
                      <div className="history-clear-confirm">
                        <p>
                          {pendingClearMode === 'filtered'
                            ? t('history.clearFilteredConfirm', filteredCount)
                            : pendingClearMode === 'missing_photo'
                              ? t('history.clearMissingPhotoConfirm', stats.missing_photo_count)
                              : pendingClearMode === 'older_than_days'
                                ? t('history.clearOlder30Confirm')
                                : t('history.clearAllConfirm', stats.total)}
                        </p>
                        <div className="history-clear-confirm__btns">
                          <button
                            type="button"
                            className="scan-card__del-confirm"
                            disabled={isBulkBusy}
                            onClick={handleExecuteClearMode}
                          >
                            {t('history.deleteConfirmBtn')}
                          </button>
                          <button
                            type="button"
                            className="scan-card__del-cancel"
                            disabled={isBulkBusy}
                            onClick={() => setPendingClearMode(null)}
                          >
                            {t('history.deleteCancelBtn')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {compareMode && (
          <div className="history-compare-bar" role="region" aria-label={t('history.compareToggle')}>
            <p className="history-compare-bar__hint">{t('history.comparePickHint')}</p>
            <button
              type="button"
              className="btn btn-primary history-compare-bar__btn"
              disabled={selectedIds.length !== 2}
              onClick={handleRunCompare}
            >
              <GitCompareIcon size={16} />
              <span>{t('history.compareSelectedBtn', selectedIds.length)}</span>
            </button>
          </div>
        )}

        {manageMode && (
          <div className="history-manage-bar" role="region" aria-label={t('history.manageToggle')}>
            <button
              type="button"
              className="btn btn-secondary history-manage-bar__select"
              onClick={handleSelectVisibleToggle}
            >
              {allVisibleSelected
                ? t('history.clearSelectionBtn')
                : t('history.selectVisibleBtn')}
            </button>

            {confirmSelectedBulk ? (
              <div className="history-manage-bar__confirm">
                <span>
                  {t('history.deleteSelectedConfirmPrompt', manageSelectedIds.length)}
                </span>
                <button
                  type="button"
                  className="scan-card__del-confirm"
                  disabled={isBulkBusy}
                  onClick={handleConfirmSelectedBulkDelete}
                >
                  {t('history.deleteConfirmBtn')}
                </button>
                <button
                  type="button"
                  className="scan-card__del-cancel"
                  disabled={isBulkBusy}
                  onClick={() => setConfirmSelectedBulk(false)}
                >
                  {t('history.deleteCancelBtn')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn history-manage-bar__del"
                disabled={manageSelectedIds.length === 0 || isBulkBusy}
                onClick={() => setConfirmSelectedBulk(true)}
              >
                <TrashIcon size={15} />
                <span>{t('history.deleteSelectedBtn', manageSelectedIds.length)}</span>
              </button>
            )}
          </div>
        )}

        {errorInfo && (
          <div className="history-error" role="alert">
            <AlertTriangleIcon size={18} />
            <span>{translateError(errorInfo)}</span>
          </div>
        )}

        {isInitialLoading ? (
          <p className="history-loading">{t('history.loading')}</p>
        ) : scans.length === 0 ? (
          <section className="history-empty">
            <div className="history-empty__icon">
              <LeafIcon size={28} />
            </div>
            <h2>
              {hasActiveFilters ? t('history.emptyFilteredTitle') : t('history.emptyTitle')}
            </h2>
            <p>
              {hasActiveFilters ? t('history.emptyFilterBody') : t('history.emptyBody')}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleResetFilters}
              >
                <span>{t('history.resetFilters')}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleGoSelectFlower}
              >
                <span>{t('history.selectFlowerCta')}</span>
              </button>
            )}
          </section>
        ) : (
          <div className={`history-sections ${isRefreshing ? 'is-refreshing' : ''}`}>
            {pinnedScans.length > 0 && (
              <section className="history-group" aria-label={t('history.pinnedSectionTitle')}>
                <div className="history-group__head">
                  <span className="history-group__pin-icon">
                    <PinIcon size={14} filled />
                  </span>
                  <h2>{t('history.pinnedSectionTitle')}</h2>
                  <span className="history-group__count">{pinnedScans.length}</span>
                </div>
                <div className="history-grid">{pinnedScans.map(renderScanCard)}</div>
              </section>
            )}

            {unpinnedDateGroups.map((group) => (
              <section key={group.key} className="history-group">
                {group.title && (
                  <div className="history-group__head">
                    <h2>{group.title}</h2>
                    <span className="history-group__count">{group.items.length}</span>
                  </div>
                )}
                <div className="history-grid">{group.items.map(renderScanCard)}</div>
              </section>
            ))}

            {remainingUnpinned > 0 && (
              <div className="history-pagination-wrap">
                <button
                  type="button"
                  className="btn btn-secondary history-show-more"
                  onClick={() => setVisibleUnpinnedLimit((n) => n + PAGE_BATCH_SIZE)}
                >
                  {t('history.showMoreBtn', remainingUnpinned)}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {undoToast && (
        <div className="history-undo-toast" role="status" aria-live="polite">
          <span>
            {t('history.undoRemovedText')}
            {undoToast.label ? ` · ${undoToast.label}` : ''}
          </span>
          <button
            type="button"
            className="history-undo-toast__btn"
            onClick={handleUndoDelete}
          >
            {t('history.undoBtn')}
          </button>
        </div>
      )}

      {isCompareOpen && (
        <CompareScansModal
          comparison={comparisonData}
          isLoading={isComparing}
          errorMessage={compareError}
          onClose={() => setIsCompareOpen(false)}
        />
      )}
    </main>
  )
}
