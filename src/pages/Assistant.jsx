import { useCallback, useEffect, useRef, useState } from 'react'
import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import './Assistant.css'
import API_BASE_URL from '../config/api'

const API_URL = `${API_BASE_URL}/conversations`

const getToken = () => sessionStorage.getItem('mindoraToken')

function Assistant({ user: authenticatedUser, onLogout }) {
  const [user] = useState(() => {
    if (authenticatedUser) return authenticatedUser

    try {
      return JSON.parse(sessionStorage.getItem('mindoraUser'))
    } catch {
      return null
    }
  })

  const [conversations, setConversations] = useState([])
  const [activeConversation, setActiveConversation] = useState(null)

  const [message, setMessage] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)

  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [sending, setSending] = useState(false)

  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [copiedIndex, setCopiedIndex] = useState(null)

  const textareaRef = useRef(null)
  const chatEndRef = useRef(null)

  const apiRequest = useCallback(async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${getToken()}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong.')
    }

    return data
  }, [])

  const fetchConversations = useCallback(async () => {
    const data = await apiRequest(API_URL)
    setConversations(Array.isArray(data) ? data : [])
  }, [apiRequest])

  const openConversation = async (id) => {
    setError('')

    try {
      const data = await apiRequest(`${API_URL}/${id}`)
      setActiveConversation(data)
      setMessage('')
      setHistoryOpen(false)
    } catch (err) {
      setError(err.message || 'Unable to open conversation.')
    }
  }

  useEffect(() => {
    const loadConversations = async () => {
      try {
        await fetchConversations()
      } catch (err) {
        setError(err.message || 'Unable to load conversations.')
      } finally {
        setLoading(false)
      }
    }

    loadConversations()
  }, [fetchConversations])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConversation?.messages?.length, sending])

  const createNewChat = async () => {
    if (creating) return null

    setCreating(true)
    setError('')

    try {
      const data = await apiRequest(API_URL, {
        method: 'POST',
      })

      setConversations((previous) => [data, ...previous])
      setActiveConversation(data)
      setMessage('')
      setHistoryOpen(false)

      return data
    } catch (err) {
      setError(err.message || 'Unable to create conversation.')
      return null
    } finally {
      setCreating(false)
    }
  }

  const handleRename = async (id) => {
    const title = editTitle.trim()

    if (!title) {
      setError('Please enter a conversation title.')
      return
    }

    try {
      const data = await apiRequest(`${API_URL}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      })

      setConversations((previous) =>
        previous.map((item) =>
          item._id === id ? { ...item, title: data.title } : item,
        ),
      )

      if (activeConversation?._id === id) {
        setActiveConversation(data)
      }

      setEditingId(null)
      setEditTitle('')
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to rename conversation.')
    }
  }

  const handleDelete = async (conversation) => {
    const confirmed = window.confirm(
      `Delete "${conversation.title}"? This cannot be undone.`,
    )

    if (!confirmed) return

    try {
      await apiRequest(`${API_URL}/${conversation._id}`, {
        method: 'DELETE',
      })

      setConversations((previous) =>
        previous.filter((item) => item._id !== conversation._id),
      )

      if (activeConversation?._id === conversation._id) {
        setActiveConversation(null)
      }

      setError('')
    } catch (err) {
      setError(err.message || 'Unable to delete conversation.')
    }
  }

  const handleSendMessage = async (event) => {
    event.preventDefault()

    const text = message.trim()

    if (!text || sending) return

    if (!activeConversation) {
      setError('Please create a new chat first.')
      return
    }

    setSending(true)
    setError('')
    setMessage('')

    try {
      const data = await apiRequest(
        `${API_URL}/${activeConversation._id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            content: text,
          }),
        },
      )

      const updatedConversation = data.conversation

      setActiveConversation(updatedConversation)

      setConversations((previous) => {
        const updatedList = previous.map((item) =>
          item._id === updatedConversation._id
            ? {
                ...item,
                title: updatedConversation.title,
                updatedAt: updatedConversation.updatedAt,
              }
            : item,
        )

        return updatedList.sort(
          (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
        )
      })
    } catch (err) {
      setMessage(text)
      setError(err.message || 'Unable to send message.')
    } finally {
      setSending(false)
    }
  }

  const suggestions = [
    {
      icon: 'notes',
      title: 'Explain a concept',
      text: 'Explain a difficult topic in simple terms.',
    },
    {
      icon: 'projects',
      title: 'Programming help',
      text: 'Help me understand a programming problem.',
    },
    {
      icon: 'layers',
      title: 'Study notes',
      text: 'Help me create organized study notes.',
    },
    {
      icon: 'target',
      title: 'Test my knowledge',
      text: 'Create practice questions for my subject.',
    },
  ]

  const handleSuggestion = async (text) => {
    let conversation = activeConversation

    if (!conversation) {
      conversation = await createNewChat()
    }

    if (conversation) {
      setMessage(text)
      textareaRef.current?.focus()
    }
  }

  const copyMessage = async (content, index) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 1500)
    } catch {
      // Clipboard unavailable
    }
  }

  const handleNavigate = (page) => {
    const routes = {
      dashboard: '/dashboard',
      chats: '/chats',
      communities: '/communities',
      assistant: '/assistant',
      resources: '/resources',
      notes: '/notes',
      projects: '/projects',
      calendar: '/calendar',
      profile: '/profile',
    }

    if (routes[page]) {
      window.dispatchEvent(
        new CustomEvent('mindora-navigate', { detail: routes[page] }),
      )
    }
  }

  const handleLogout = () => {
    if (onLogout) {
      onLogout()
    } else {
      sessionStorage.removeItem('mindoraToken')
      sessionStorage.removeItem('mindoraUser')
      window.location.href = '/'
    }
  }

  const formatDate = (date) => {
    if (!date) return ''

    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    })
  }

  const renderUserAvatar = () => {
    if (user?.profilePicture) {
      return <img src={user.profilePicture} alt="Your profile" />
    }

    return user?.username?.charAt(0)?.toUpperCase() || 'U'
  }

  return (
    <AppShell
      activePage="assistant"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
      fixedHeight
      className="assistant-layout"
    >
      <div className="assistant-content">
        {/* Mobile history backdrop */}
        {historyOpen && (
          <div
            className="assistant-history-backdrop"
            onClick={() => setHistoryOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* CONVERSATION HISTORY */}
        <aside
          className={`assistant-history ${historyOpen ? 'history-open' : ''}`}
        >
          <div className="assistant-history-header">
            <div>
              <span className="assistant-eyebrow">AI WORKSPACE</span>
              <h2>Conversations</h2>
            </div>

            <button
              type="button"
              className="assistant-new-chat"
              onClick={createNewChat}
              disabled={creating}
              title="Start a new conversation"
              aria-label="Start a new conversation"
            >
              <Icon name="plus" size={16} />
            </button>
          </div>

          <button
            type="button"
            className="ui-btn ui-btn-primary assistant-new-chat-full"
            onClick={createNewChat}
            disabled={creating}
          >
            <Icon name="plus" size={15} />
            <span>{creating ? 'Creating...' : 'New conversation'}</span>
          </button>

          <div className="assistant-history-list">
            <span className="assistant-list-label">RECENT CHATS</span>

            {loading ? (
              <div className="assistant-history-empty">
                Loading conversations...
              </div>
            ) : conversations.length === 0 ? (
              <div className="assistant-history-empty">
                <div className="assistant-empty-icon">
                  <Icon name="chats" size={20} />
                </div>
                <p>No conversations yet.</p>
                <small>Start your first AI study chat.</small>
              </div>
            ) : (
              conversations.map((conversation) => (
                <div
                  className={`assistant-history-item ${
                    activeConversation?._id === conversation._id
                      ? 'assistant-history-active'
                      : ''
                  }`}
                  key={conversation._id}
                >
                  <button
                    type="button"
                    className="assistant-history-select"
                    onClick={() => openConversation(conversation._id)}
                  >
                    <span className="assistant-history-icon">
                      <Icon name="chats" size={15} />
                    </span>

                    <span className="assistant-history-details">
                      {editingId === conversation._id ? (
                        <input
                          className="assistant-rename-input"
                          value={editTitle}
                          autoFocus
                          maxLength={100}
                          onChange={(event) => setEditTitle(event.target.value)}
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              handleRename(conversation._id)
                            }
                            if (event.key === 'Escape') {
                              setEditingId(null)
                            }
                          }}
                        />
                      ) : (
                        <strong>{conversation.title}</strong>
                      )}

                      <small>{formatDate(conversation.updatedAt)}</small>
                    </span>
                  </button>

                  <div className="assistant-history-actions">
                    {editingId === conversation._id ? (
                      <button
                        type="button"
                        title="Save title"
                        aria-label="Save title"
                        onClick={() => handleRename(conversation._id)}
                      >
                        <Icon name="check" size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        title="Rename conversation"
                        aria-label="Rename conversation"
                        onClick={() => {
                          setEditingId(conversation._id)
                          setEditTitle(conversation.title)
                        }}
                      >
                        <Icon name="edit" size={13} />
                      </button>
                    )}

                    <button
                      type="button"
                      title="Delete conversation"
                      aria-label="Delete conversation"
                      onClick={() => handleDelete(conversation)}
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* CHAT SECTION */}
        <section className="assistant-chat">
          <div className="assistant-chat-header">
            <div className="assistant-chat-heading">
              <button
                type="button"
                className="assistant-history-toggle"
                onClick={() => setHistoryOpen((prev) => !prev)}
                aria-label="Toggle conversations"
              >
                <Icon name="chats" size={16} />
                <span>Chats</span>
              </button>

              <div className="assistant-avatar">
                <Icon name="assistant" size={19} />
              </div>

              <div>
                <h2>{activeConversation?.title || 'Mindora Assistant'}</h2>

                <p>
                  <span className="assistant-status-dot" />
                  Your AI learning companion
                </p>
              </div>
            </div>

            <span className="assistant-header-badge">AI STUDY SPACE</span>
          </div>

          {error && (
            <div className="assistant-error">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Dismiss error"
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          )}

          <div className="assistant-chat-body">
            {!activeConversation ? (
              <div className="assistant-welcome">
                <div className="assistant-welcome-icon">
                  <Icon name="assistant" size={28} />
                </div>

                <span className="mindora-eyebrow">
                  WELCOME TO YOUR AI STUDY SPACE
                </span>

                <h1>
                  Let&apos;s make learning
                  <span> simpler.</span>
                </h1>

                <p>
                  Ask questions, break down tough concepts, debug code, and
                  organize your study notes in one calm space.
                </p>

                <button
                  type="button"
                  className="ui-btn ui-btn-primary assistant-start-btn"
                  onClick={createNewChat}
                  disabled={creating}
                >
                  <span>
                    {creating ? 'Creating...' : 'Start a conversation'}
                  </span>
                  <Icon name="arrow-right" size={15} />
                </button>

                <div className="assistant-suggestions">
                  <h3>SUGGESTED PROMPTS</h3>

                  <div className="assistant-suggestion-grid">
                    {suggestions.map((item) => (
                      <button
                        type="button"
                        className="assistant-suggestion-card"
                        key={item.title}
                        onClick={() => handleSuggestion(item.text)}
                      >
                        <span className="suggestion-icon">
                          <Icon name={item.icon} size={18} />
                        </span>
                        <strong>{item.title}</strong>
                        <p>{item.text}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="assistant-active-chat">
                <div className="assistant-chat-date">
                  <span>CONVERSATION</span>
                </div>

                {activeConversation.messages?.length === 0 ? (
                  <div className="assistant-empty-chat">
                    <div className="assistant-welcome-icon">
                      <Icon name="assistant" size={24} />
                    </div>
                    <h2>What would you like to learn today?</h2>
                    <p>
                      Ask a question below to get started with this conversation.
                    </p>
                  </div>
                ) : (
                  activeConversation.messages?.map((item, index) => (
                    <div
                      className={`assistant-message-row ${
                        item.role === 'user'
                          ? 'assistant-user-row'
                          : 'assistant-ai-row'
                      }`}
                      key={item._id || index}
                    >
                      {item.role === 'assistant' && (
                        <div className="assistant-message-avatar assistant-ai-avatar">
                          <Icon name="assistant" size={15} />
                        </div>
                      )}

                      <div
                        className={`assistant-message ${
                          item.role === 'user'
                            ? 'assistant-user-message'
                            : 'assistant-ai-message'
                        }`}
                      >
                        <p>{item.content}</p>

                        <div className="assistant-msg-meta">
                          {item.role === 'assistant' && (
                            <button
                              type="button"
                              className="assistant-copy-btn"
                              onClick={() => copyMessage(item.content, index)}
                              title="Copy response"
                            >
                              <Icon
                                name={copiedIndex === index ? 'check' : 'copy'}
                                size={12}
                              />
                              <span>
                                {copiedIndex === index ? 'Copied' : 'Copy'}
                              </span>
                            </button>
                          )}

                          <span>
                            {item.timestamp
                              ? new Date(item.timestamp).toLocaleTimeString(
                                  'en-IN',
                                  {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  },
                                )
                              : ''}
                          </span>
                        </div>
                      </div>

                      {item.role === 'user' && (
                        <div className="assistant-message-avatar assistant-user-avatar">
                          {renderUserAvatar()}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {sending && (
                  <div className="assistant-message-row assistant-ai-row">
                    <div className="assistant-message-avatar assistant-ai-avatar">
                      <Icon name="assistant" size={15} />
                    </div>

                    <div className="assistant-message assistant-ai-message assistant-thinking">
                      <p>Mindora is thinking...</p>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            )}
          </div>

          {/* MESSAGE INPUT */}
          <div className="assistant-input-area">
            <form className="assistant-input-box" onSubmit={handleSendMessage}>
              <textarea
                ref={textareaRef}
                placeholder={
                  activeConversation
                    ? 'Ask Mindora anything about your studies...'
                    : 'Start a new conversation to begin...'
                }
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                disabled={!activeConversation || sending}
                rows={1}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    handleSendMessage(event)
                  }
                }}
              />

              <button
                type="submit"
                disabled={
                  !activeConversation || !message.trim() || sending
                }
                title="Send message"
                aria-label="Send message"
              >
                <Icon name={sending ? 'clock' : 'send'} size={16} />
              </button>
            </form>

            <p className="assistant-input-disclaimer">
              Mindora AI is designed to support your learning. Always review
              important information.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  )
}

export default Assistant
