import { useEffect, useRef, useState } from 'react'
import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import API_BASE_URL from '../config/api'
import './Profile.css'

const PROFILE_API = `${API_BASE_URL}/profile`

const getToken = () => sessionStorage.getItem('mindoraToken')

const getStoredUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem('mindoraUser')) || null
  } catch {
    return null
  }
}

const getSavedTheme = () => {
  return localStorage.getItem('mindoraTheme') === 'dark'
}

const compressProfileImage = (file) => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'))
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      const image = new Image()

      image.onload = () => {
        const canvas = document.createElement('canvas')
        const maxSize = 512

        let width = image.width
        let height = image.height

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width)
          width = maxSize
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height)
          height = maxSize
        }

        canvas.width = width
        canvas.height = height

        const context = canvas.getContext('2d')

        if (!context) {
          reject(new Error('Unable to process this image.'))
          return
        }

        context.drawImage(image, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.78))
      }

      image.onerror = () => {
        reject(new Error('Unable to process this image.'))
      }

      image.src = reader.result
    }

    reader.onerror = () => {
      reject(new Error('Unable to read the selected image.'))
    }

    reader.readAsDataURL(file)
  })
}

const formatDate = (date) => {
  if (!date) return 'Not available'

  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const getLevelName = (level) => {
  const names = [
    'Beginner',
    'Learner',
    'Contributor',
    'Knowledge Sharer',
    'Scholar',
    'Master Scholar',
  ]

  return names[Math.min(Math.max((level || 1) - 1, 0), names.length - 1)]
}

function Profile({ user: authenticatedUser, onLogout }) {
  const [user, setUser] = useState(authenticatedUser || getStoredUser())

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [editing, setEditing] = useState(false)
  const [darkMode, setDarkMode] = useState(getSavedTheme)

  const fileInputRef = useRef(null)

  const [form, setForm] = useState({
    username: '',
    bio: '',
    profilePicture: '',
  })

  // Apply & sync global dark mode
  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light'
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('mindoraTheme', theme)
    window.dispatchEvent(new CustomEvent('mindora-theme-change', { detail: theme }))
  }, [darkMode])

  useEffect(() => {
    const onThemeChange = (event) => {
      if (event.detail) {
        setDarkMode(event.detail === 'dark')
      }
    }
    window.addEventListener('mindora-theme-change', onThemeChange)
    return () => window.removeEventListener('mindora-theme-change', onThemeChange)
  }, [])

  const toggleDarkMode = () => {
    setDarkMode((previous) => !previous)
  }

  // Fetch profile
  useEffect(() => {
    const controller = new AbortController()

    const loadProfile = async () => {
      try {
        const token = getToken()

        if (!token) {
          window.location.href = '/login'
          return
        }

        const response = await fetch(PROFILE_API, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load profile.')
        }

        const profile = data.user

        if (!profile) {
          throw new Error('Profile information not found.')
        }

        setUser(profile)

        setForm({
          username: profile.username || '',
          bio: profile.bio || '',
          profilePicture: profile.profilePicture || '',
        })

        sessionStorage.setItem('mindoraUser', JSON.stringify(profile))
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load profile.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      controller.abort()
    }
  }, [])

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleImageSelect = async (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    setError('')

    if (file.size > 10 * 1024 * 1024) {
      setError('Please select an image smaller than 10 MB.')
      event.target.value = ''
      return
    }

    try {
      const compressedImage = await compressProfileImage(file)

      setForm((previous) => ({
        ...previous,
        profilePicture: compressedImage,
      }))
    } catch (err) {
      setError(err.message || 'Unable to process the selected image.')
    }

    event.target.value = ''
  }

  const handleSave = async (event) => {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (form.username.trim().length < 3) {
      setError('Username must contain at least 3 characters.')
      return
    }

    if (form.username.trim().length > 25) {
      setError('Username cannot exceed 25 characters.')
      return
    }

    if (form.bio.length > 200) {
      setError('Bio cannot exceed 200 characters.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(PROFILE_API, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          username: form.username.trim(),
          bio: form.bio.trim(),
          profilePicture: form.profilePicture,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update profile.')
      }

      setUser(data.user)

      setForm({
        username: data.user.username || '',
        bio: data.user.bio || '',
        profilePicture: data.user.profilePicture || '',
      })

      sessionStorage.setItem('mindoraUser', JSON.stringify(data.user))

      setEditing(false)
      setSuccess('Your profile has been updated successfully!')
    } catch (err) {
      setError(err.message || 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({
      username: user?.username || '',
      bio: user?.bio || '',
      profilePicture: user?.profilePicture || '',
    })

    setEditing(false)
    setError('')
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
    const confirmed = window.confirm(
      'Are you sure you want to log out of Mindora?',
    )

    if (!confirmed) return

    sessionStorage.removeItem('mindoraToken')
    sessionStorage.removeItem('mindoraUser')

    if (typeof onLogout === 'function') {
      onLogout()
      return
    }

    window.location.href = '/'
  }

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to delete your Mindora account? This action cannot be undone.',
    )

    if (!confirmed) return

    const finalConfirmation = window.confirm(
      'Final confirmation: Your account and associated data will be permanently deleted. Continue?',
    )

    if (!finalConfirmation) return

    setDeleting(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(PROFILE_API, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete account.')
      }

      sessionStorage.removeItem('mindoraToken')
      sessionStorage.removeItem('mindoraUser')

      alert('Your Mindora account has been deleted.')

      if (typeof onLogout === 'function') {
        onLogout()
        return
      }

      window.location.href = '/'
    } catch (err) {
      setError(err.message || 'Unable to delete account.')
    } finally {
      setDeleting(false)
    }
  }

  const totalXP = user?.totalXP || 0
  const level = user?.level || 1

  const levelThresholds = [0, 100, 300, 600, 1000, 2000]

  const currentThreshold = levelThresholds[level - 1] || 0
  const nextThreshold = levelThresholds[level] || null

  const xpProgress = nextThreshold
    ? Math.min(
        100,
        Math.max(
          0,
          ((totalXP - currentThreshold) / (nextThreshold - currentThreshold)) *
            100,
        ),
      )
    : 100

  const xpHistory = [...(user?.xpHistory || [])]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 6)

  if (loading) {
    return (
      <AppShell
        activePage="profile"
        user={user}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      >
        <main className="mindora-shell-content">
          <div className="profile-loading">Loading your profile...</div>
        </main>
      </AppShell>
    )
  }

  return (
    <AppShell
      activePage="profile"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <main className="mindora-shell-content profile-content">
        {/* PAGE HEADING */}
        <div className="mindora-page-header profile-heading">
          <div>
            <span className="mindora-eyebrow">YOUR ACCOUNT</span>
            <h1>My Profile</h1>
            <p>
              Manage your personal details, track learning XP, and configure
              workspace preferences.
            </p>
          </div>

          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={() => {
              setError('')
              setSuccess('')

              setForm({
                username: user?.username || '',
                bio: user?.bio || '',
                profilePicture: user?.profilePicture || '',
              })

              setEditing(true)
            }}
          >
            <Icon name="edit" size={15} />
            <span>Edit Profile</span>
          </button>
        </div>

        {/* ALERTS */}
        {error && !editing && (
          <div className="ui-alert ui-alert--error">
            <span>{error}</span>
            <button
              type="button"
              className="ui-alert-close"
              onClick={() => setError('')}
              aria-label="Dismiss error"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        )}

        {success && (
          <div className="ui-alert ui-alert--success">
            <span>{success}</span>
            <button
              type="button"
              className="ui-alert-close"
              onClick={() => setSuccess('')}
              aria-label="Dismiss message"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        )}

        {/* PROFILE OVERVIEW */}
        <section className="profile-overview-card">
          <div className="profile-avatar">
            {user?.profilePicture ? (
              <img
                src={user.profilePicture}
                alt="Profile"
                onError={(event) => {
                  event.currentTarget.style.display = 'none'
                }}
              />
            ) : (
              <span>{user?.username?.charAt(0).toUpperCase() || 'S'}</span>
            )}
          </div>

          <div className="profile-overview-info">
            <span className="profile-member-label">MINDORA MEMBER</span>

            <h2>{user?.username || 'Student'}</h2>

            <p>{user?.email || 'No email available'}</p>

            <div className="profile-member-meta">
              <span className="profile-level-badge">
                <Icon name="award" size={13} />
                {getLevelName(level)}
              </span>
              <span>·</span>
              <span>Joined {formatDate(user?.createdAt)}</span>
            </div>

            <p className="profile-bio">
              {user?.bio ||
                'No bio added yet. Tell others a little about yourself!'}
            </p>
          </div>
        </section>

        {/* LEARNING STATISTICS */}
        <section className="profile-stats-grid">
          <div className="profile-stat-card">
            <div className="profile-stat-icon xp-stat-icon">
              <Icon name="sparkles" size={20} />
            </div>

            <div>
              <span>Total Experience</span>
              <h2>{totalXP} XP</h2>
              <p>Earned through contributions</p>
            </div>
          </div>

          <div className="profile-stat-card">
            <div className="profile-stat-icon level-stat-icon">
              <Icon name="award" size={20} />
            </div>

            <div>
              <span>Current Level</span>
              <h2>Level {level}</h2>
              <p>{getLevelName(level)}</p>
            </div>
          </div>

          <div className="profile-stat-card">
            <div className="profile-stat-icon activity-stat-icon">
              <Icon name="clock" size={20} />
            </div>

            <div>
              <span>XP Activities</span>
              <h2>{user?.xpHistory?.length || 0}</h2>
              <p>Total recorded activities</p>
            </div>
          </div>
        </section>

        {/* XP PROGRESS */}
        <section className="profile-xp-card">
          <div className="profile-xp-heading">
            <div>
              <span>YOUR LEARNING JOURNEY</span>
              <h2>
                Level {level} — {getLevelName(level)}
              </h2>
            </div>

            <strong>{totalXP} XP</strong>
          </div>

          <div className="profile-xp-track">
            <div
              className="profile-xp-fill"
              style={{ width: `${xpProgress}%` }}
            />
          </div>

          <div className="profile-xp-footer">
            <span>{currentThreshold} XP</span>

            <span>
              {nextThreshold
                ? `${nextThreshold - totalXP} XP to next level`
                : 'Maximum level reached'}
            </span>

            <span>{nextThreshold || totalXP} XP</span>
          </div>
        </section>

        {/* XP HISTORY & SETTINGS */}
        <div className="profile-two-col">
          <section className="profile-history-card">
            <div className="profile-section-heading">
              <h2>Recent XP Activity</h2>
              <p>Your latest learning contributions.</p>
            </div>

            {xpHistory.length === 0 ? (
              <div className="profile-empty-history">
                <div className="profile-empty-icon">
                  <Icon name="sparkles" size={20} />
                </div>
                <h3>No activity yet</h3>
                <p>
                  Your XP activities will appear here as you contribute to
                  Mindora.
                </p>
              </div>
            ) : (
              <div className="profile-history-list">
                {xpHistory.map((activity, index) => (
                  <div
                    className="profile-history-item"
                    key={`${activity.date}-${index}`}
                  >
                    <div className="history-icon">
                      <Icon name="sparkles" size={16} />
                    </div>

                    <div className="history-details">
                      <strong>
                        {activity.description || activity.action}
                      </strong>
                      <span>{formatDate(activity.date)}</span>
                    </div>

                    <strong className="history-points">
                      +{activity.points} XP
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ACCOUNT SETTINGS */}
          <section className="profile-settings-card">
            <div className="profile-section-heading">
              <h2>Account Settings</h2>
              <p>Manage your appearance and account preferences.</p>
            </div>

            <div className="profile-setting-item">
              <div className="profile-setting-info">
                <div className="profile-setting-icon">
                  <Icon name={darkMode ? 'sun' : 'moon'} size={18} />
                </div>

                <div>
                  <h3>Dark Mode</h3>
                  <p>Switch between light and dark appearance.</p>
                </div>
              </div>

              <button
                type="button"
                className={`profile-theme-toggle ${darkMode ? 'active' : ''}`}
                onClick={toggleDarkMode}
                aria-label="Toggle dark mode"
                aria-pressed={darkMode}
              >
                <span />
              </button>
            </div>

            <div className="profile-setting-item">
              <div className="profile-setting-info">
                <div className="profile-setting-icon">
                  <Icon name="logout" size={18} />
                </div>

                <div>
                  <h3>Log Out</h3>
                  <p>Sign out of your Mindora account.</p>
                </div>
              </div>

              <button
                type="button"
                className="ui-btn ui-btn-secondary ui-btn-sm"
                onClick={handleLogout}
              >
                Log Out
              </button>
            </div>

            <div className="profile-setting-item profile-danger-setting">
              <div className="profile-setting-info">
                <div className="profile-setting-icon">
                  <Icon name="alert" size={18} />
                </div>

                <div>
                  <h3>Delete Account</h3>
                  <p>Permanently delete your account and associated data.</p>
                </div>
              </div>

              <button
                type="button"
                className="ui-btn ui-btn-danger ui-btn-sm"
                onClick={handleDeleteAccount}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* EDIT PROFILE POPUP */}
      {editing && (
        <div
          className="ui-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              handleCancel()
            }
          }}
        >
          <section
            className="ui-modal profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
          >
            <div className="profile-modal-header">
              <div>
                <span className="mindora-eyebrow">ACCOUNT SETTINGS</span>
                <h2 id="profile-modal-title">Edit Profile</h2>
                <p>Update your personal information.</p>
              </div>

              <button
                type="button"
                className="ui-icon-btn"
                onClick={handleCancel}
                disabled={saving}
                aria-label="Close edit profile"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="profile-picture-editor">
                <div className="profile-picture-preview">
                  {form.profilePicture ? (
                    <img src={form.profilePicture} alt="Profile preview" />
                  ) : (
                    <span>
                      {form.username?.charAt(0)?.toUpperCase() || 'S'}
                    </span>
                  )}
                </div>

                <div className="profile-picture-actions">
                  <strong>Profile Picture</strong>
                  <p>Choose a picture from your computer.</p>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={handleImageSelect}
                  />

                  <div className="profile-picture-buttons">
                    <button
                      type="button"
                      className="ui-btn ui-btn-primary ui-btn-sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Choose from PC
                    </button>

                    {form.profilePicture && (
                      <button
                        type="button"
                        className="ui-btn ui-btn-danger ui-btn-sm"
                        onClick={() =>
                          setForm((previous) => ({
                            ...previous,
                            profilePicture: '',
                          }))
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <small>JPG, PNG or WEBP · Maximum 10 MB</small>
                </div>
              </div>

              <div className="profile-form-group">
                <label htmlFor="profile-username">Username</label>
                <input
                  id="profile-username"
                  type="text"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  minLength={3}
                  maxLength={25}
                  required
                />
                <small>3–25 characters.</small>
              </div>

              <div className="profile-form-group">
                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                />
                <small>Email address cannot be changed here.</small>
              </div>

              <div className="profile-form-group">
                <label htmlFor="profile-bio">About Me</label>
                <textarea
                  id="profile-bio"
                  name="bio"
                  value={form.bio}
                  onChange={handleChange}
                  maxLength={200}
                  rows={3}
                  placeholder="Write something about yourself..."
                />
                <small>{form.bio.length}/200 characters</small>
              </div>

              {error && (
                <div className="ui-alert ui-alert--error">{error}</div>
              )}

              <div className="profile-form-actions">
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  onClick={handleCancel}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ui-btn ui-btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  )
}

export default Profile
