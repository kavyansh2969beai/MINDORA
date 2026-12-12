import { useEffect, useRef, useState } from 'react'
import Icon from '../ui/Icons'
import './Navbar.css'
import { API_ORIGIN } from '../../config/api'

const WORKSPACE_DESTINATIONS = [
  { id: 'dashboard', label: 'Home & Overview', hint: 'Tasks, stats & recent activity', icon: 'home' },
  { id: 'calendar', label: 'Calendar', hint: 'Deadlines & daily schedule', icon: 'calendar' },
  { id: 'notes', label: 'My Notes', hint: 'Rich notebooks & study pages', icon: 'notes' },
  { id: 'resources', label: 'Resource Hub', hint: 'Shared PDFs, notes & XP leaderboard', icon: 'resources' },
  { id: 'projects', label: 'Projects', hint: 'Academic & personal builds', icon: 'projects' },
  { id: 'chats', label: 'Personal Chats', hint: 'Direct student messaging', icon: 'chats' },
  { id: 'communities', label: 'Communities', hint: 'Study groups & discussions', icon: 'communities' },
  { id: 'assistant', label: 'AI Study Assistant', hint: 'Concepts, code & study help', icon: 'assistant' },
  { id: 'profile', label: 'Profile & Settings', hint: 'Account, XP & appearance', icon: 'profile' },
]

const PAGE_TITLES = {
  dashboard: 'Home',
  calendar: 'Calendar',
  notes: 'My Notes',
  resources: 'Resources',
  projects: 'Projects',
  chats: 'Chats',
  communities: 'Communities',
  assistant: 'AI Assistant',
  profile: 'Profile',
}

function getStoredUser() {
  try {
    const storedUser = sessionStorage.getItem('mindoraUser')
    return storedUser ? JSON.parse(storedUser) : null
  } catch {
    return null
  }
}

function Navbar({ user, activePage, onToggleSidebar, onNavigate }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isDark, setIsDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark',
  )

  const searchRef = useRef(null)
  const inputRef = useRef(null)

  const storedUser = getStoredUser()
  const currentUser = user || storedUser || {}

  const username = currentUser.username || currentUser.name || 'Student'
  const profilePicture = currentUser.profilePicture || ''

  const avatarUrl = profilePicture
  ? profilePicture.startsWith('http') || profilePicture.startsWith('data:')
    ? profilePicture
    : `${API_ORIGIN}${profilePicture.startsWith('/') ? '' : '/'}${profilePicture}`
  : ''

  // Sync theme across Navbar & Profile Settings
  useEffect(() => {
    const syncTheme = () => {
      setIsDark(document.documentElement.getAttribute('data-theme') === 'dark')
    }
    window.addEventListener('mindora-theme-change', syncTheme)
    window.addEventListener('storage', syncTheme)
    return () => {
      window.removeEventListener('mindora-theme-change', syncTheme)
      window.removeEventListener('storage', syncTheme)
    }
  }, [])

  // Keyboard shortcut Ctrl+K / Cmd+K for quick jump
  useEffect(() => {
    const handleGlobalKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
        setSearchFocused(true)
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    if (!searchFocused) return
    const handleOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchFocused(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [searchFocused])

  const filteredDestinations = WORKSPACE_DESTINATIONS.filter((item) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      item.label.toLowerCase().includes(q) ||
      item.hint.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
    )
  })

  const navigateToPage = (pageId) => {
    setSearchFocused(false)
    setSearchQuery('')
    if (typeof onNavigate === 'function') {
      onNavigate(pageId)
    } else {
      window.dispatchEvent(
        new CustomEvent('mindora-navigate', {
          detail: `/${pageId === 'dashboard' ? 'dashboard' : pageId}`,
        }),
      )
    }
  }

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    if (filteredDestinations.length > 0) {
      const target = filteredDestinations[selectedIndex] || filteredDestinations[0]
      navigateToPage(target.id)
    }
  }

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelectedIndex((prev) =>
        filteredDestinations.length ? (prev + 1) % filteredDestinations.length : 0,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelectedIndex((prev) =>
        filteredDestinations.length
          ? (prev - 1 + filteredDestinations.length) % filteredDestinations.length
          : 0,
      )
    } else if (event.key === 'Escape') {
      setSearchFocused(false)
      inputRef.current?.blur()
    }
  }

  const toggleTheme = () => {
    const nextTheme = isDark ? 'light' : 'dark'
    document.documentElement.setAttribute('data-theme', nextTheme)
    localStorage.setItem('mindoraTheme', nextTheme)
    setIsDark(nextTheme === 'dark')
    window.dispatchEvent(new CustomEvent('mindora-theme-change', { detail: nextTheme }))
  }

  const pageLabel =
    PAGE_TITLES[activePage] ||
    WORKSPACE_DESTINATIONS.find((d) =>
      window.location.pathname.startsWith(`/${d.id}`),
    )?.label ||
    'Workspace'

  return (
    <header className="dashboard-navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="navbar-menu-button"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
        >
          <Icon name="menu" size={19} />
        </button>

        <span className="navbar-page-pill">{pageLabel}</span>

        <div className="navbar-search-wrapper" ref={searchRef}>
          <form className="navbar-search" onSubmit={handleSearchSubmit}>
            <Icon name="search" size={16} />
            <input
              ref={inputRef}
              type="search"
              placeholder="Jump to notes, chats, resources..."
              value={searchQuery}
              onFocus={() => {
                setSearchFocused(true)
                setSelectedIndex(0)
              }}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setSelectedIndex(0)
                setSearchFocused(true)
              }}
              onKeyDown={handleSearchKeyDown}
              aria-label="Quick jump to workspace"
            />
            <kbd className="navbar-kbd">Ctrl K</kbd>
          </form>

          {searchFocused && (
            <div className="navbar-jump-menu" role="listbox">
              <div className="navbar-jump-header">
                {searchQuery.trim() ? 'Matching spaces' : 'Quick jump'}
              </div>

              {filteredDestinations.length === 0 ? (
                <div className="navbar-jump-empty">
                  No matching workspace found.
                </div>
              ) : (
                filteredDestinations.map((dest, idx) => (
                  <button
                    key={dest.id}
                    type="button"
                    role="option"
                    aria-selected={idx === selectedIndex}
                    className={`navbar-jump-item ${
                      idx === selectedIndex ? 'is-selected' : ''
                    }`}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => navigateToPage(dest.id)}
                  >
                    <span className="navbar-jump-icon">
                      <Icon name={dest.icon} size={16} />
                    </span>
                    <span className="navbar-jump-text">
                      <strong>{dest.label}</strong>
                      <small>{dest.hint}</small>
                    </span>
                    <Icon name="arrow-right" size={14} className="navbar-jump-arrow" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="navbar-right">
        <div className="navbar-status" title="Workspace synced">
          <span className="status-indicator" />
          <span>Live</span>
        </div>

        <button
          type="button"
          className="navbar-theme-btn"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <Icon name={isDark ? 'sun' : 'moon'} size={17} />
        </button>

        <button
          type="button"
          className="navbar-profile"
          onClick={() => navigateToPage('profile')}
          aria-label="Open profile"
        >
          <div className="navbar-avatar">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${username}'s profile`}
                onError={(event) => {
                  event.currentTarget.style.display = 'none'
                }}
              />
            ) : (
              username.charAt(0).toUpperCase()
            )}
          </div>

          <div className="navbar-user-details">
            <strong>{username}</strong>
            <span>{currentUser.role || currentUser.designation || 'Student'}</span>
          </div>
        </button>
      </div>
    </header>
  )
}

export default Navbar
