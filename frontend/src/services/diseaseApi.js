const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

function buildUrl(path) {
  return `${API_BASE}${path}`
}

async function parseJsonSafe(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export class ApiRequestError extends Error {
  constructor(message, { code = 'UNKNOWN_ERROR', status = 0, payload = null } = {}) {
    super(message)
    this.name = 'ApiRequestError'
    this.code = code
    this.status = status
    this.payload = payload
  }
}

export async function fetchApiHealth() {
  try {
    const response = await fetch(buildUrl('/api/health'))
    const data = await parseJsonSafe(response)
    if (!response.ok || !data) {
      throw new ApiRequestError(
        data?.message || 'Unable to verify backend health status.',
        { code: data?.error_code || 'HEALTH_CHECK_FAILED', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the FloriCare Flask backend. Ensure the backend server is running on port 5000.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function fetchSupportedDiseases(flowerId, lang = 'en') {
  try {
    const query =
      lang && lang !== 'en' ? `?lang=${encodeURIComponent(lang)}` : ''
    const response = await fetch(
      buildUrl(`/api/disease/list/${encodeURIComponent(flowerId)}${query}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load supported diseases for this flower.',
        { code: data?.error_code || 'CATALOG_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to connect to the backend while loading pathology references.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function fetchDiseaseInfo(diseaseName, flowerId) {
  try {
    const query = flowerId ? `?flower=${encodeURIComponent(flowerId)}` : ''
    const response = await fetch(
      buildUrl(`/api/disease/info/${encodeURIComponent(diseaseName)}${query}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load disease details.',
        { code: data?.error_code || 'INFO_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to connect to the backend while retrieving disease information.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

const PREDICT_TIMEOUT_MS = 35000

export async function predictPlantDisease({ file, flowerId, plantLabel = '' }) {
  const formData = new FormData()
  formData.append('flower', flowerId)
  formData.append('image', file)
  const trimmedLabel = typeof plantLabel === 'string' ? plantLabel.trim() : ''
  if (trimmedLabel) {
    formData.append('plant_label', trimmedLabel.slice(0, 80))
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), PREDICT_TIMEOUT_MS)

  let response
  try {
    response = await fetch(buildUrl('/api/disease/predict'), {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiRequestError(
        'Analysis timed out after 35 seconds. The AI service may be busy—please try again.',
        { code: 'REQUEST_TIMEOUT', status: 504 },
      )
    }
    throw new ApiRequestError(
      'Unable to connect to the FloriCare AI backend. Please verify that the Flask server is running and try again.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  } finally {
    clearTimeout(timeoutId)
  }

  const data = await parseJsonSafe(response)
  if (!data) {
    throw new ApiRequestError(
      'The server returned an unexpected empty response. Please try again.',
      { code: 'INVALID_RESPONSE', status: response.status },
    )
  }

  if (!response.ok || !data.success) {
    throw new ApiRequestError(
      data.message || 'Disease analysis could not be completed for this image.',
      {
        code: data.error_code || 'PREDICTION_FAILED',
        status: response.status,
        payload: data,
      },
    )
  }

  return data
}

const CHAT_TIMEOUT_MS = 35000

export async function fetchChatSessions({ q = '', flower = '' } = {}) {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q.trim())
  if (flower.trim()) params.set('flower', flower.trim())
  const suffix = params.toString() ? `?${params.toString()}` : ''

  try {
    const response = await fetch(buildUrl(`/api/chat/sessions${suffix}`))
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load saved conversations.',
        { code: data?.error_code || 'CHAT_HISTORY_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the FloriCare backend to load chat history.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function fetchChatSession(sessionId) {
  try {
    const response = await fetch(
      buildUrl(`/api/chat/sessions/${encodeURIComponent(sessionId)}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load conversation.',
        { code: data?.error_code || 'SESSION_NOT_FOUND', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the FloriCare backend to open this conversation.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function sendChatMessage({
  sessionId = null,
  flower,
  diseaseName,
  detectionContext = null,
  message,
  language = 'en',
}) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS)

  let response
  try {
    response = await fetch(buildUrl('/api/chat/message'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId || undefined,
        flower,
        disease_name: diseaseName,
        detection_context: detectionContext || undefined,
        message,
        language,
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiRequestError(
        'The assistant timed out after 35 seconds. Please try sending your question again.',
        { code: 'REQUEST_TIMEOUT', status: 504 },
      )
    }
    throw new ApiRequestError(
      'Unable to reach the FloriCare AI assistant. Check that the Flask server is running.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  } finally {
    clearTimeout(timeoutId)
  }

  const data = await parseJsonSafe(response)
  if (!data) {
    throw new ApiRequestError(
      'The server returned an empty response. Please try again.',
      { code: 'INVALID_RESPONSE', status: response.status },
    )
  }

  if (!response.ok || !data.success) {
    throw new ApiRequestError(
      data.message || 'Unable to get a response from FloriCare AI.',
      {
        code: data.error_category || data.error_code || 'CHAT_ERROR',
        status: response.status,
        payload: data,
      },
    )
  }

  return data
}

export async function deleteChatSession(sessionId) {
  try {
    const response = await fetch(
      buildUrl(`/api/chat/sessions/${encodeURIComponent(sessionId)}`),
      { method: 'DELETE' },
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to delete this conversation.',
        { code: data?.error_code || 'DELETE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while deleting this conversation.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function fetchChecklistProgress(reportId) {
  try {
    const response = await fetch(
      buildUrl(`/api/checklist/${encodeURIComponent(reportId)}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load checklist progress.',
        { code: data?.error_code || 'CHECKLIST_LOAD_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while loading checklist state.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function saveChecklistItem(reportId, itemKey, checked) {
  try {
    const response = await fetch(
      buildUrl(`/api/checklist/${encodeURIComponent(reportId)}`),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_key: itemKey, checked: Boolean(checked) }),
      },
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to save checklist step.',
        { code: data?.error_code || 'CHECKLIST_SAVE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while saving checklist progress.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

const TRANSLATE_TIMEOUT_MS = 35000

export async function translateDiseaseReport({ reportId, language, report }) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), TRANSLATE_TIMEOUT_MS)

  let response
  try {
    response = await fetch(buildUrl('/api/disease/translate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_id: reportId,
        language,
        report,
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiRequestError(
        'Report translation timed out after 35 seconds. Showing the verified English report instead.',
        { code: 'timeout', status: 504 },
      )
    }
    throw new ApiRequestError(
      'Unable to reach the translation service. Showing the verified English report instead.',
      { code: 'network_error', status: 0 },
    )
  } finally {
    clearTimeout(timeoutId)
  }

  const data = await parseJsonSafe(response)
  if (!data) {
    throw new ApiRequestError(
      'The translation server returned an empty response. Showing English report.',
      { code: 'INVALID_RESPONSE', status: response.status },
    )
  }

  if (!response.ok || !data.success) {
    throw new ApiRequestError(
      data.message || 'Unable to translate report right now. Showing English report.',
      {
        code: data.error_category || data.error_code || 'TRANSLATE_ERROR',
        status: response.status,
        payload: data,
      },
    )
  }

  return data
}

export async function fetchTreatmentPlan(reportId) {
  try {
    const response = await fetch(
      buildUrl(`/api/treatment/plan/${encodeURIComponent(reportId)}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load treatment plan.',
        { code: data?.error_code || 'TREATMENT_PLAN_LOAD_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while loading treatment plan.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function startTreatmentPlan({
  reportId,
  flower,
  diseaseName,
  setupType = 'polyhouse',
  spreadLevel = 'spreading',
  repeatIntervalDays = 7,
}) {
  try {
    const response = await fetch(buildUrl('/api/treatment/plan'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_id: reportId,
        flower,
        disease_name: diseaseName,
        setup_type: setupType,
        spread_level: spreadLevel,
        repeat_interval_days: repeatIntervalDays,
      }),
    })
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to start treatment plan.',
        { code: data?.error_code || 'TREATMENT_PLAN_CREATE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while starting treatment plan.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function logTreatmentStep({
  reportId,
  actionTier,
  itemName,
  fracGroup = null,
  performedAt = null,
  notes = '',
}) {
  try {
    const response = await fetch(buildUrl('/api/treatment/log'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_id: reportId,
        action_tier: actionTier,
        item_name: itemName,
        frac_group: fracGroup || undefined,
        performed_at: performedAt || undefined,
        notes: notes || '',
      }),
    })
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to log treatment action.',
        { code: data?.error_code || 'TREATMENT_LOG_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while saving treatment log.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function deleteTreatmentLog(logId) {
  try {
    const response = await fetch(
      buildUrl(`/api/treatment/log/${encodeURIComponent(logId)}`),
      { method: 'DELETE' },
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to undo treatment log entry.',
        { code: data?.error_code || 'TREATMENT_LOG_DELETE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while removing treatment log entry.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function fetchScanHistory({
  flower = 'all',
  resultType = 'all',
  severity = 'all',
  q = '',
  dateFrom = '',
  dateTo = '',
  sort = 'newest',
  limit = 200,
  offset = 0,
} = {}) {
  const params = new URLSearchParams()
  if (flower) params.set('flower', flower)
  if (resultType && resultType !== 'all') params.set('result_type', resultType)
  if (severity && severity !== 'all') params.set('severity', severity)
  if (q && q.trim()) params.set('q', q.trim())
  if (dateFrom) params.set('date_from', dateFrom)
  if (dateTo) params.set('date_to', dateTo)
  if (sort && sort !== 'newest') params.set('sort', sort)
  if (limit) params.set('limit', String(limit))
  if (offset) params.set('offset', String(offset))
  try {
    const response = await fetch(buildUrl(`/api/scans?${params.toString()}`))
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load saved scan history.',
        { code: data?.error_code || 'HISTORY_LOAD_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while loading scan history.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function updateScanMetadata(reportId, { plantLabel, isPinned } = {}) {
  const body = {}
  if (plantLabel !== undefined) body.plant_label = plantLabel
  if (isPinned !== undefined) body.is_pinned = Boolean(isPinned)

  try {
    const response = await fetch(
      buildUrl(`/api/scans/${encodeURIComponent(reportId)}`),
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to update saved scan details.',
        { code: data?.error_code || 'SCAN_UPDATE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while updating scan details.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function bulkDeleteScans(payload) {
  try {
    const response = await fetch(buildUrl('/api/scans/bulk-delete'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to remove selected scans.',
        { code: data?.error_code || 'BULK_DELETE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while clearing scans.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function fetchSavedScan(reportId) {
  try {
    const response = await fetch(
      buildUrl(`/api/scans/${encodeURIComponent(reportId)}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to open saved scan report.',
        { code: data?.error_code || 'SCAN_NOT_FOUND', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while opening saved scan.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function deleteSavedScan(reportId) {
  try {
    const response = await fetch(
      buildUrl(`/api/scans/${encodeURIComponent(reportId)}`),
      { method: 'DELETE' },
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to delete saved scan.',
        { code: data?.error_code || 'SCAN_DELETE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while deleting saved scan.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export function deleteSavedScanKeepalive(reportId) {
  if (!reportId) return
  try {
    fetch(buildUrl(`/api/scans/${encodeURIComponent(reportId)}`), {
      method: 'DELETE',
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Ignore keepalive teardown errors cleanly
  }
}

export async function compareSavedScans(fromId, toId) {
  const params = new URLSearchParams({ from: fromId, to: toId })
  try {
    const response = await fetch(
      buildUrl(`/api/scans/compare?${params.toString()}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to compare selected scans.',
        { code: data?.error_code || 'COMPARE_ERROR', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Unable to reach the backend while comparing scans.',
      { code: 'NETWORK_ERROR', status: 0 },
    )
  }
}

export async function searchWeatherCity(query) {
  const params = new URLSearchParams({ q: query })
  try {
    const response = await fetch(
      buildUrl(`/api/weather/geocode?${params.toString()}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to search city weather.',
        { code: data?.error_code || 'WEATHER_UNAVAILABLE', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Live local weather is currently unavailable.',
      { code: 'WEATHER_UNAVAILABLE', status: 0 },
    )
  }
}

export async function fetchSprayWindow({ lat, lon }) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon) })
  try {
    const response = await fetch(
      buildUrl(`/api/weather/spray-window?${params.toString()}`),
    )
    const data = await parseJsonSafe(response)
    if (!response.ok || !data?.success) {
      throw new ApiRequestError(
        data?.message || 'Unable to load live spray-window forecast.',
        { code: data?.error_code || 'WEATHER_UNAVAILABLE', status: response.status, payload: data },
      )
    }
    return data
  } catch (error) {
    if (error instanceof ApiRequestError) throw error
    throw new ApiRequestError(
      'Live local weather is currently unavailable.',
      { code: 'WEATHER_UNAVAILABLE', status: 0 },
    )
  }
}
