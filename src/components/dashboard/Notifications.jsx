import { useEffect, useState } from 'react'
import socket from '../../utils/socket'
import Icon from '../ui/Icons'
import './Notifications.css'
import API_BASE_URL from '../../config/api'

const API = `${API_BASE_URL}/notifications`

const categories = ['all', 'chat', 'friend', 'task', 'project', 'community']

const categoryIconMap = {
  chat: 'chats',
  friend: 'communities',
  task: 'check',
  project: 'projects',
  community: 'globe',
  system: 'sparkles',
}

const getHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${sessionStorage.getItem('mindoraToken')}`,
})

const formatDate = (date) => {
  if (!date) return ''

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) return ''

  return parsedDate.toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function Notifications({ onNavigate }) {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [activeFilter, setActiveFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchNotifications = async () => {
    try {
      setError('')

      const response = await fetch(`${API}?limit=20`, {
        headers: getHeaders(),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load notifications.')
      }

      setNotifications(data.notifications || [])
      setUnreadCount(data.unreadCount || 0)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true

    const timer = setTimeout(() => {
      if (isMounted) {
        fetchNotifications()
      }
    }, 0)

    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const handleNewNotification = (notification) => {
      if (!notification?._id) return

      setNotifications((previous) => {
        if (previous.some((item) => item._id === notification._id)) {
          return previous
        }

        return [notification, ...previous].slice(0, 20)
      })

      if (!notification.isRead) {
        setUnreadCount((previous) => previous + 1)
      }
    }

    socket.on('new_notification', handleNewNotification)

    return () => {
      socket.off('new_notification', handleNewNotification)
    }
  }, [])

  const markAsRead = async (notification) => {
    if (notification.isRead) return true

    try {
      const response = await fetch(`${API}/${notification._id}/read`, {
        method: 'PATCH',
        headers: getHeaders(),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to mark as read.')
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notification._id ? { ...item, isRead: true } : item,
        ),
      )

      setUnreadCount((previous) => Math.max(0, previous - 1))

      return true
    } catch (err) {
      console.error(err.message)
      return false
    }
  }

  const markAllAsRead = async () => {
    try {
      const response = await fetch(`${API}/read-all`, {
        method: 'PATCH',
        headers: getHeaders(),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update notifications.')
      }

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, isRead: true })),
      )

      setUnreadCount(0)
    } catch (err) {
      console.error(err.message)
    }
  }

  const deleteNotification = async (event, notification) => {
    event.stopPropagation()

    try {
      const response = await fetch(`${API}/${notification._id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete notification.')
      }

      setNotifications((previous) =>
        previous.filter((item) => item._id !== notification._id),
      )

      if (!notification.isRead) {
        setUnreadCount((previous) => Math.max(0, previous - 1))
      }
    } catch (err) {
      console.error(err.message)
    }
  }

  const handleNotificationClick = async (notification) => {
    const success = await markAsRead(notification)

    if (!success) return

    const allowedRoutes = [
      '/dashboard',
      '/chats',
      '/communities',
      '/assistant',
      '/resources',
      '/notes',
      '/projects',
      '/calendar',
      '/profile',
    ]

    if (
      notification.target &&
      allowedRoutes.includes(notification.target)
    ) {
      const page = notification.target.replace('/', '')

      if (onNavigate) {
        onNavigate(page)
      }
    }
  }

  const filteredNotifications =
    activeFilter === 'all'
      ? notifications
      : notifications.filter((item) => item.category === activeFilter)

  return (
    <section className="notifications-section">
      <div className="notifications-header">
        <div>
          <div className="notifications-heading">
            <h2>Notifications</h2>

            {unreadCount > 0 && (
              <span className="notifications-count">{unreadCount}</span>
            )}
          </div>

          <p>Stay updated with what is happening.</p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            className="notifications-mark-all"
            onClick={markAllAsRead}
          >
            Mark all read
          </button>
        )}
      </div>

      <div className="notifications-filters">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            className={activeFilter === category ? 'active' : ''}
            onClick={() => setActiveFilter(category)}
          >
            {category === 'all'
              ? 'All'
              : category.charAt(0).toUpperCase() + category.slice(1)}
          </button>
        ))}
      </div>

      <div className="notifications-list">
        {loading ? (
          <div className="notifications-message">Loading notifications...</div>
        ) : error ? (
          <div className="notifications-message notifications-error">
            <p>{error}</p>

            <button
              type="button"
              className="ui-btn ui-btn-secondary ui-btn-sm"
              onClick={fetchNotifications}
            >
              Try again
            </button>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="notifications-empty">
            <div className="notifications-empty-icon">
              <Icon name="sparkles" size={20} />
            </div>

            <h3>
              {activeFilter === 'all'
                ? "You're all caught up!"
                : `No ${activeFilter} notifications`}
            </h3>

            <p>
              Important updates will appear here when something happens.
            </p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <article
              key={notification._id}
              className={`notification-card ${
                notification.isRead ? 'is-read' : 'is-unread'
              }`}
              onClick={() => handleNotificationClick(notification)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleNotificationClick(notification)
                }
              }}
            >
              <div
                className={`notification-card-icon ${notification.category || 'system'}`}
              >
                <Icon
                  name={categoryIconMap[notification.category] || 'sparkles'}
                  size={16}
                />
              </div>

              <div className="notification-card-content">
                <div className="notification-card-title">
                  <h3>{notification.title}</h3>

                  {!notification.isRead && (
                    <span className="notification-dot" />
                  )}
                </div>

                {notification.message && <p>{notification.message}</p>}

                <span className="notification-card-time">
                  {formatDate(notification.createdAt)}
                </span>
              </div>

              <button
                type="button"
                className="notification-delete-button"
                title="Delete notification"
                aria-label="Delete notification"
                onClick={(event) => deleteNotification(event, notification)}
              >
                <Icon name="close" size={14} />
              </button>
            </article>
          ))
        )}
      </div>

      <div className="notifications-footer">
        Showing {filteredNotifications.length} of {notifications.length}{' '}
        notifications
      </div>
    </section>
  )
}

export default Notifications
