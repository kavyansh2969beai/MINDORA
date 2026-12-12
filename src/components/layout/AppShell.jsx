import { useEffect, useState } from 'react'
import Sidebar from './Sidebar'
import Navbar from './Navbar'

function AppShell({
  activePage,
  user,
  onNavigate,
  onLogout,
  fixedHeight = false,
  className = '',
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    if (!sidebarOpen) return

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [sidebarOpen])

  const handleNavigate = (page) => {
    setSidebarOpen(false)
    if (typeof onNavigate === 'function') {
      onNavigate(page)
      return
    }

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

    const target = routes[page]
    if (target) {
      window.dispatchEvent(new CustomEvent('mindora-navigate', { detail: target }))
    }
  }

  return (
    <div
      className={`mindora-shell ${fixedHeight ? 'mindora-shell--fixed' : ''} ${className}`.trim()}
    >
      {sidebarOpen && (
        <div
          className="mindora-shell-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={`mindora-sidebar-slot ${sidebarOpen ? 'sidebar-open' : ''}`}
      >
        <Sidebar
          activePage={activePage}
          user={user}
          onNavigate={handleNavigate}
          onLogout={onLogout}
          onCloseMobile={() => setSidebarOpen(false)}
        />
      </div>

      <div className="mindora-shell-main">
        <Navbar
          user={user}
          activePage={activePage}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onNavigate={handleNavigate}
        />

        {children}
      </div>
    </div>
  )
}

export default AppShell
