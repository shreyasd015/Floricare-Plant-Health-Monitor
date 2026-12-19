import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  deleteChatSession,
  fetchChatSession,
  fetchChatSessions,
  sendChatMessage,
} from '../../services/diseaseApi'
import {
  ChatBubbleIcon,
  CloseIcon,
  HistoryIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  TrashIcon,
} from '../Icons'
import './DiseaseChatWidget.css'
import SafeMarkdown from './SafeMarkdown'

const MAX_MESSAGE_CHARS = 2000

let localMsgSequence = 0
function buildLocalMessage(role, content, createdAt) {
  localMsgSequence += 1
  return {
    id: `local-${role}-${localMsgSequence}`,
    role,
    content,
    created_at: createdAt || new Date().toISOString(),
  }
}

function getSessionStorageKey(flower, disease) {
  const f = (flower || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const d = (disease || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `floricare_chat_session_${f}_${d}`
}

function formatTimestamp(isoString) {
  if (!isoString) return ''
  try {
    const date = new Date(isoString)
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function DiseaseChatWidget({ result }) {
  const flower = result.flower
  const diseaseName = result.disease
  const storageKey = useMemo(
    () => getSessionStorageKey(flower, diseaseName),
    [flower, diseaseName],
  )

  const [isOpen, setIsOpen] = useState(false)
  const [view, setView] = useState('chat') // 'chat' | 'history'
  const [sessionId, setSessionId] = useState(() => {
    try {
      return window.sessionStorage.getItem(storageKey) || null
    } catch {
      return null
    }
  })
  const [activeTitle, setActiveTitle] = useState(`${flower} — ${diseaseName}`)
  const [messages, setMessages] = useState([])
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isLoadingSession, setIsLoadingSession] = useState(() => {
    try {
      return Boolean(window.sessionStorage.getItem(storageKey))
    } catch {
      return false
    }
  })
  const [chatError, setChatError] = useState(null)

  const [historyItems, setHistoryItems] = useState([])
  const [historyQuery, setHistoryQuery] = useState('')
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState(null)

  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const detectionContext = useMemo(
    () => ({
      flower: result.flower,
      disease: result.disease,
      scientific_name: result.scientific_name,
      severity: result.severity,
      severity_label: result.severity_label,
      detection_source: result.detection_source,
      ai_observations: result.ai_observations,
    }),
    [result],
  )

  const starterChips = useMemo(
    () => [
      'Explain the main symptoms',
      'Immediate actions to take',
      'How to prevent it spreading',
    ],
    [],
  )

  const persistSessionId = useCallback(
    (id) => {
      setSessionId(id)
      try {
        if (id) {
          window.sessionStorage.setItem(storageKey, id)
        } else {
          window.sessionStorage.removeItem(storageKey)
        }
      } catch {
        // Ignore storage quota/privacy restrictions cleanly
      }
    },
    [storageKey],
  )

  // Restore saved active thread on mount if sessionStorage has a sessionId
  useEffect(() => {
    let savedId
    try {
      savedId = window.sessionStorage.getItem(storageKey)
    } catch {
      savedId = null
    }

    if (!savedId) return

    let active = true
    fetchChatSession(savedId)
      .then((data) => {
        if (!active || !data?.session) return
        setSessionId(data.session.id)
        setActiveTitle(data.session.title)
        setMessages(data.session.messages || [])
      })
      .catch(() => {
        if (!active) return
        persistSessionId(null)
      })
      .finally(() => {
        if (active) setIsLoadingSession(false)
      })

    return () => {
      active = false
    }
  }, [storageKey, persistSessionId])

  useEffect(() => {
    if (isOpen && view === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isSending, isOpen, view])

  const loadHistory = useCallback(async (searchText = '') => {
    setIsLoadingHistory(true)
    setHistoryError(null)
    try {
      const data = await fetchChatSessions({ q: searchText })
      setHistoryItems(data.sessions || [])
    } catch (err) {
      setHistoryError(err.message || 'Unable to load chat history.')
    } finally {
      setIsLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen || view !== 'history') return
    const timer = setTimeout(() => {
      loadHistory(historyQuery)
    }, 180)
    return () => clearTimeout(timer)
  }, [isOpen, view, historyQuery, loadHistory])

  const handleOpenHistory = () => {
    setView((prev) => (prev === 'history' ? 'chat' : 'history'))
    setChatError(null)
  }

  const handleNewChat = () => {
    persistSessionId(null)
    setActiveTitle(`${flower} — ${diseaseName}`)
    setMessages([])
    setChatError(null)
    setView('chat')
    setTimeout(() => textareaRef.current?.focus(), 50)
  }

  const handleResumeSession = async (id) => {
    setIsLoadingSession(true)
    setChatError(null)
    try {
      const data = await fetchChatSession(id)
      const sess = data.session
      persistSessionId(sess.id)
      setActiveTitle(sess.title)
      setMessages(sess.messages || [])
      setView('chat')
    } catch (err) {
      setHistoryError(err.message || 'Could not open this conversation.')
    } finally {
      setIsLoadingSession(false)
    }
  }

  const handleDeleteSession = async (event, id) => {
    event.stopPropagation()
    setHistoryError(null)
    try {
      await deleteChatSession(id)
      setHistoryItems((prev) => prev.filter((item) => item.id !== id))
      if (sessionId === id) {
        persistSessionId(null)
        setActiveTitle(`${flower} — ${diseaseName}`)
        setMessages([])
      }
    } catch (err) {
      setHistoryError(err.message || 'Unable to delete this conversation.')
    }
  }

  const submitQuestion = async (rawQuestion) => {
    const trimmed = (rawQuestion ?? inputText).trim()
    if (!trimmed || isSending) return
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      setChatError(`Please keep questions under ${MAX_MESSAGE_CHARS} characters.`)
      return
    }

    setChatError(null)
    setIsSending(true)
    setInputText('')

    const optimisticUserMsg = buildLocalMessage('user', trimmed)
    setMessages((prev) => [...prev, optimisticUserMsg])

    try {
      const data = await sendChatMessage({
        sessionId,
        flower,
        diseaseName,
        detectionContext: sessionId ? undefined : detectionContext,
        message: trimmed,
      })
      persistSessionId(data.session_id)
      if (data.title) setActiveTitle(data.title)
      setMessages((prev) => [
        ...prev,
        buildLocalMessage('assistant', data.reply, data.created_at),
      ])
    } catch (err) {
      // Remove optimistic unsaved message so retry doesn't duplicate it
      setMessages((prev) =>
        prev.filter((item) => item.id !== optimisticUserMsg.id),
      )
      setInputText(trimmed)
      setChatError(
        err.message || 'Unable to reach FloriCare AI. Please try again.',
      )
    } finally {
      setIsSending(false)
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submitQuestion()
    }
  }

  return (
    <div className="flori-chat">
      {!isOpen && (
        <button
          type="button"
          className="flori-chat__fab"
          onClick={() => setIsOpen(true)}
          aria-label="Ask FloriCare AI"
          title="Ask FloriCare AI"
        >
          <ChatBubbleIcon size={23} />
          <span className="flori-chat__fab-label">Ask FloriCare AI</span>
        </button>
      )}

      {isOpen && (
        <section
          className="flori-chat__drawer"
          role="dialog"
          aria-label="FloriCare AI Plant Care Assistant"
        >
          <header className="flori-chat__header">
            <div className="flori-chat__header-info">
              <div className="flori-chat__title-row">
                <ChatBubbleIcon size={18} />
                <h3>FloriCare AI Assistant</h3>
              </div>
              <span className="flori-chat__context-badge" title={activeTitle}>
                {activeTitle}
              </span>
            </div>

            <div className="flori-chat__header-actions">
              <button
                type="button"
                className={`flori-chat__icon-btn ${
                  view === 'history' ? 'flori-chat__icon-btn--active' : ''
                }`}
                onClick={handleOpenHistory}
                title={view === 'history' ? 'Back to Chat' : 'Chat History'}
                aria-label={view === 'history' ? 'Back to Chat' : 'Chat History'}
              >
                <HistoryIcon size={17} />
              </button>
              <button
                type="button"
                className="flori-chat__icon-btn"
                onClick={handleNewChat}
                title="New Chat"
                aria-label="New Chat"
              >
                <PlusIcon size={17} />
              </button>
              <button
                type="button"
                className="flori-chat__icon-btn"
                onClick={() => setIsOpen(false)}
                title="Close Assistant"
                aria-label="Close Assistant"
              >
                <CloseIcon size={18} />
              </button>
            </div>
          </header>

          {view === 'history' ? (
            <div className="flori-chat__history">
              <div className="flori-chat__search-wrap">
                <SearchIcon size={16} />
                <input
                  type="search"
                  className="flori-chat__search"
                  placeholder="Search past chats by flower, disease, or topic..."
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                />
              </div>

              {historyError && (
                <p className="flori-chat__inline-error" role="alert">
                  {historyError}
                </p>
              )}

              {isLoadingHistory ? (
                <p className="flori-chat__empty-note">
                  Loading saved conversations...
                </p>
              ) : historyItems.length === 0 ? (
                <div className="flori-chat__empty-box">
                  <p>No saved conversations found.</p>
                  <button
                    type="button"
                    className="btn btn-secondary flori-chat__back-chat"
                    onClick={() => setView('chat')}
                  >
                    Return to Active Chat
                  </button>
                </div>
              ) : (
                <ul className="flori-chat__history-list">
                  {historyItems.map((item) => (
                    <li
                      key={item.id}
                      className={`flori-chat__history-item ${
                        item.id === sessionId
                          ? 'flori-chat__history-item--active'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="flori-chat__history-main"
                        onClick={() => handleResumeSession(item.id)}
                      >
                        <div className="flori-chat__history-top">
                          <strong>{item.title}</strong>
                          <span>{formatTimestamp(item.updated_at)}</span>
                        </div>
                        <p className="flori-chat__history-preview">
                          {item.last_message || `${item.message_count} messages`}
                        </p>
                      </button>
                      <button
                        type="button"
                        className="flori-chat__delete-btn"
                        onClick={(e) => handleDeleteSession(e, item.id)}
                        title="Delete conversation"
                        aria-label={`Delete ${item.title}`}
                      >
                        <TrashIcon size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div className="flori-chat__messages">
                {isLoadingSession ? (
                  <p className="flori-chat__empty-note">
                    Restoring conversation...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="flori-chat__welcome">
                    <p className="flori-chat__welcome-title">
                      Ask about <strong>{diseaseName}</strong> on your{' '}
                      <strong>{flower}</strong>
                    </p>
                    <p className="flori-chat__welcome-sub">
                      Answers are anchored to FloriCare’s verified pathology
                      database and your preliminary photo assessment. Tell me if
                      you grow in pots or polyhouse beds for tailored advice.
                    </p>
                    <div className="flori-chat__chips">
                      {starterChips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          className="flori-chat__chip"
                          onClick={() => submitQuestion(chip)}
                          disabled={isSending}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flori-chat__msg flori-chat__msg--${msg.role}`}
                    >
                      <div className="flori-chat__bubble">
                        {msg.role === 'assistant' ? (
                          <SafeMarkdown text={msg.content} />
                        ) : (
                          <p>{msg.content}</p>
                        )}
                      </div>
                      <span className="flori-chat__time">
                        {formatTimestamp(msg.created_at)}
                      </span>
                    </div>
                  ))
                )}

                {isSending && (
                  <div className="flori-chat__msg flori-chat__msg--assistant">
                    <div className="flori-chat__bubble flori-chat__bubble--typing">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {chatError && (
                <div className="flori-chat__error-bar" role="alert">
                  {chatError}
                </div>
              )}

              <form
                className="flori-chat__composer"
                onSubmit={(e) => {
                  e.preventDefault()
                  submitQuestion()
                }}
              >
                <textarea
                  ref={textareaRef}
                  rows={2}
                  className="flori-chat__input"
                  placeholder={`Ask about ${diseaseName} care, symptoms, or prevention...`}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  maxLength={MAX_MESSAGE_CHARS}
                  disabled={isSending}
                />
                <div className="flori-chat__composer-footer">
                  <span className="flori-chat__hint">
                    Enter to send · Shift+Enter for new line
                  </span>
                  <button
                    type="submit"
                    className="btn btn-primary flori-chat__send"
                    disabled={!inputText.trim() || isSending}
                    aria-label="Send message"
                  >
                    <span>Send</span>
                    <SendIcon size={15} />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}
    </div>
  )
}
