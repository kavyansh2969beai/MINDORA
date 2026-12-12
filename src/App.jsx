import { useEffect, useState } from 'react'
import Dashboard from './pages/Dashboard'
import Resources from './pages/Resources'
import Notes from './pages/Notes'
import Calendar from './pages/Calendar'
import Assistant from './pages/Assistant'
import Projects from './pages/Projects'
import Profile from './pages/Profile'
import Chats from './pages/Chats'
import Communities from './pages/Communities'
import Icon from './components/ui/Icons'
import LandingPage from './components/landing/LandingPage'
import API_BASE_URL from './config/api'
import './App.css'

// ==========================================
// GLOBAL THEME INITIALIZATION
// ==========================================

const savedTheme =
  localStorage.getItem('mindoraTheme') === 'dark' ? 'dark' : 'light'

document.documentElement.setAttribute('data-theme', savedTheme)

// ==========================================
// API
// ==========================================

const API_URL = `${API_BASE_URL}/auth`

const getNormalizedPath = () =>
  window.location.pathname.replace(/\/+$/, '') || '/'

// ==========================================
// PROFILE IMAGE COMPRESSION
// ==========================================

const compressProfileImage = (file) => {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

    if (!allowedTypes.includes(file.type)) {
      reject(new Error('Please select a JPG, PNG, or WebP image.'))
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image size must be less than 10 MB.'))
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      const image = new Image()

      image.onload = () => {
        const canvas = document.createElement('canvas')
        const MAX_SIZE = 512

        let width = image.width
        let height = image.height

        if (width > height && width > MAX_SIZE) {
          height = Math.round((height * MAX_SIZE) / width)
          width = MAX_SIZE
        } else if (height > MAX_SIZE) {
          width = Math.round((width * MAX_SIZE) / height)
          height = MAX_SIZE
        }

        canvas.width = width
        canvas.height = height

        const context = canvas.getContext('2d')

        if (!context) {
          reject(new Error('Could not process this image.'))
          return
        }

        context.drawImage(image, 0, 0, width, height)

        const compressedImage = canvas.toDataURL('image/jpeg', 0.78)

        const base64Length = compressedImage.split(',')[1]?.length || 0
        const approximateSize = Math.ceil((base64Length * 3) / 4)

        if (approximateSize > 1.5 * 1024 * 1024) {
          reject(
            new Error(
              'This image is too large. Please choose a smaller image.',
            ),
          )
          return
        }

        resolve(compressedImage)
      }

      image.onerror = () => {
        reject(new Error('Could not load this image. Please try another one.'))
      }

      image.src = reader.result
    }

    reader.onerror = () => {
      reject(new Error('Could not read this image.'))
    }

    reader.readAsDataURL(file)
  })
}

// ==========================================
// APP COMPONENT
// ==========================================

function App() {
  const [authMode, setAuthMode] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [currentPath, setCurrentPath] = useState(getNormalizedPath)
  const [isDark, setIsDark] = useState(savedTheme === 'dark')

  // Signup profile picture
  const [profilePicture, setProfilePicture] = useState('')
  const [profilePicturePreview, setProfilePicturePreview] = useState('')
  const [signupUsername, setSignupUsername] = useState('')

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('mindoraUser')) || null
    } catch {
      return null
    }
  })

  // ==========================================
  // PROFILE PICTURE HANDLERS
  // ==========================================

  const resetProfilePicture = () => {
    setProfilePicture('')
    setProfilePicturePreview('')
  }

  const resetSignupFields = () => {
    resetProfilePicture()
    setSignupUsername('')
  }

  const handleProfilePictureChange = async (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    setAuthError('')

    try {
      const compressedImage = await compressProfileImage(file)

      setProfilePicture(compressedImage)
      setProfilePicturePreview(compressedImage)
    } catch (error) {
      setAuthError(error.message)
    }

    // Allow selecting the same file again
    event.target.value = ''
  }

  // ==========================================
  // BROWSER NAVIGATION
  // ==========================================

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(getNormalizedPath())
    }

    const handleCustomNavigate = (event) => {
      const target = event.detail

      if (!target || typeof target !== 'string') return

      const normalized = target.replace(/\/+$/, '') || '/'

      if (normalized !== getNormalizedPath()) {
        window.history.pushState({}, '', normalized)
      }

      setCurrentPath(normalized)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    window.addEventListener('popstate', handlePopState)
    window.addEventListener('mindora-navigate', handleCustomNavigate)

    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('mindora-navigate', handleCustomNavigate)
    }
  }, [])

  // ==========================================
  // CLOSE AUTH MODAL ON ESCAPE
  // ==========================================
useEffect(() => {
  if (!authMode) return

  const handleKey = (event) => {
    if (event.key === 'Escape' && !loading) {
      setAuthMode(null)
      setAuthError('')
      setProfilePicture('')
      setProfilePicturePreview('')
      setSignupUsername('')
    }
  }

  document.addEventListener('keydown', handleKey)

  return () => {
    document.removeEventListener('keydown', handleKey)
  }
}, [authMode, loading])

  // ==========================================
  // THEME
  // ==========================================

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark'

    document.documentElement.setAttribute('data-theme', next)
    localStorage.setItem('mindoraTheme', next)

    setIsDark(next === 'dark')

    window.dispatchEvent(
      new CustomEvent('mindora-theme-change', { detail: next }),
    )
  }

  // ==========================================
  // AUTH MODAL
  // ==========================================

  const openAuth = (mode) => {
    setAuthError('')
    setShowPassword(false)
    resetSignupFields()
    setAuthMode(mode)
  }

  const closeAuth = () => {
    if (loading) return

    setAuthMode(null)
    setAuthError('')
    resetSignupFields()
  }

  const switchAuthMode = (mode) => {
    if (loading) return

    setAuthError('')
    setShowPassword(false)
    resetSignupFields()
    setAuthMode(mode)
  }

  // ==========================================
  // LOGIN / REGISTER
  // ==========================================

  const handleAuth = async (event) => {
    event.preventDefault()

    setAuthError('')
    setLoading(true)

    const formData = new FormData(event.currentTarget)
    const isRegister = authMode === 'register'

    const payload = isRegister
      ? {
          username: formData.get('username')?.trim(),
          email: formData.get('email')?.trim(),
          password: formData.get('password'),
          profilePicture: profilePicture || '',
        }
      : {
          email: formData.get('email')?.trim(),
          password: formData.get('password'),
        }

    try {
      const response = await fetch(
        `${API_URL}/${isRegister ? 'register' : 'login'}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'Authentication failed. Please try again.',
        )
      }

      if (!data.token || !data.user) {
        throw new Error(
          'The server response is missing the user or authentication token.',
        )
      }

      sessionStorage.setItem('mindoraToken', data.token)
      sessionStorage.setItem('mindoraUser', JSON.stringify(data.user))

      setCurrentUser(data.user)

      setAuthMode(null)
      setAuthError('')
      resetSignupFields()

      if (
        currentPath === '/' ||
        currentPath === '/login' ||
        currentPath === '/register'
      ) {
        window.history.pushState({}, '', '/dashboard')
        setCurrentPath('/dashboard')
      }
    } catch (error) {
      console.error('Mindora authentication error:', error)

      setAuthError(
        error.message ||
          'Could not connect to Mindora. Make sure the backend is running.',
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  const logout = () => {
    sessionStorage.removeItem('mindoraToken')
    sessionStorage.removeItem('mindoraUser')

    setCurrentUser(null)
    setAuthMode(null)
    setAuthError('')
    resetSignupFields()

    window.history.pushState({}, '', '/')
    setCurrentPath('/')
  }

  // ==========================================
  // AUTHENTICATED PAGES
  // ==========================================

  if (currentUser) {
    if (currentPath === '/notes') {
      return <Notes user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/calendar') {
      return <Calendar user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/resources') {
      return <Resources user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/assistant') {
      return <Assistant user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/projects') {
      return <Projects user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/profile') {
      return <Profile user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/chats') {
      return <Chats user={currentUser} onLogout={logout} />
    }

    if (currentPath === '/communities') {
      return <Communities user={currentUser} onLogout={logout} />
    }

    return <Dashboard user={currentUser} onLogout={logout} />
  }

  // ==========================================
  // PUBLIC LANDING PAGE
  // ==========================================

  return (
    <>
      <LandingPage
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenAuth={openAuth}
      />

      {/* ========================================
          LOGIN AND REGISTRATION MODAL
      ======================================== */}

      {authMode && (
        <div
          className="auth-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAuth()
            }
          }}
        >
          <section
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >
            <button
              type="button"
              className="auth-close"
              aria-label="Close authentication form"
              disabled={loading}
              onClick={closeAuth}
            >
              <Icon name="close" size={18} />
            </button>

            <div className="auth-modal-top">
              <div className="auth-brand-mark">M</div>

              <div className="auth-mode-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  className={authMode === 'login' ? 'active' : ''}
                  disabled={loading}
                  onClick={() => switchAuthMode('login')}
                >
                  Log in
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  className={authMode === 'register' ? 'active' : ''}
                  disabled={loading}
                  onClick={() => switchAuthMode('register')}
                >
                  Sign up
                </button>
              </div>
            </div>

            <p className="auth-eyebrow">STUDY SMARTER, TOGETHER</p>

            <h2 id="auth-title">
              {authMode === 'register'
                ? 'Create your account'
                : 'Welcome back'}
            </h2>

            <p className="auth-description">
              {authMode === 'register'
                ? 'Join Mindora and step into your collaborative workspace.'
                : 'Log in to pick up right where you left off.'}
            </p>

            <form onSubmit={handleAuth}>
              {/* USERNAME */}
              {authMode === 'register' && (
                <>
                  <label className="auth-field">
                    <span>Username</span>

                    <input
                      type="text"
                      name="username"
                      placeholder="Choose a username"
                      minLength={3}
                      maxLength={25}
                      autoComplete="username"
                      value={signupUsername}
                      onChange={(event) =>
                        setSignupUsername(event.target.value)
                      }
                      required
                    />
                  </label>

                  {/* OPTIONAL PROFILE PICTURE */}
                  <div className="signup-picture-section">
                    <span className="signup-picture-heading">
                      Profile picture
                      <span className="signup-picture-optional">
                        Optional
                      </span>
                    </span>

                    <div className="signup-picture-content">
                      <div className="signup-picture-preview">
                        {profilePicturePreview ? (
                          <img
                            src={profilePicturePreview}
                            alt="Profile preview"
                          />
                        ) : (
                          <span>
                            {signupUsername.trim().charAt(0).toUpperCase() ||
                              '?'}
                          </span>
                        )}
                      </div>

                      <div className="signup-picture-actions">
                        <label
                          htmlFor="signup-profile-picture"
                          className="signup-picture-upload"
                        >
                          Choose photo
                        </label>

                        <input
                          id="signup-profile-picture"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleProfilePictureChange}
                          hidden
                        />

                        {profilePicturePreview ? (
                          <button
                            type="button"
                            className="signup-picture-remove"
                            onClick={resetProfilePicture}
                          >
                            Remove
                          </button>
                        ) : (
                          <span className="signup-picture-hint">
                            JPG, PNG or WebP · Max 10 MB
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* EMAIL */}
              <label className="auth-field">
                <span>Email address</span>

                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </label>

              {/* PASSWORD */}
              <label className="auth-field">
                <span>Password</span>

                <div className="auth-password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Enter your password"
                    minLength={8}
                    maxLength={72}
                    autoComplete={
                      authMode === 'register'
                        ? 'new-password'
                        : 'current-password'
                    }
                    required
                  />

                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                  >
                    <Icon
                      name={showPassword ? 'eye-off' : 'eye'}
                      size={16}
                    />
                  </button>
                </div>
              </label>

              {/* ERROR */}
              {authError && (
                <p className="auth-error" role="alert">
                  <Icon name="alert" size={15} />
                  <span>{authError}</span>
                </p>
              )}

              {/* SUBMIT */}
              <button
                type="submit"
                className="button button-primary auth-submit"
                disabled={loading}
              >
                {loading
                  ? 'Please wait...'
                  : authMode === 'register'
                    ? 'Create account'
                    : 'Log in'}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === 'register'
                ? 'Already have an account?'
                : "Don't have an account?"}{' '}

              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  switchAuthMode(
                    authMode === 'register' ? 'login' : 'register',
                  )
                }
              >
                {authMode === 'register' ? 'Log in' : 'Sign up'}
              </button>
            </p>
          </section>
        </div>
      )}
    </>
  )
}

export default App