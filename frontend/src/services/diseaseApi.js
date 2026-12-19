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

export async function fetchSupportedDiseases(flowerId) {
  try {
    const response = await fetch(
      buildUrl(`/api/disease/list/${encodeURIComponent(flowerId)}`),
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

export async function predictPlantDisease({ file, flowerId }) {
  const formData = new FormData()
  formData.append('flower', flowerId)
  formData.append('image', file)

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
