import Icon from '../ui/Icons'
import './Sidebar.css'

const groups = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Home', icon: 'home' },
      { id: 'resources', label: 'Resources', icon: 'resources' },
      { id: 'notes', label: 'Notes', icon: 'notes' },
      { id: 'projects', label: 'Projects', icon: 'projects' },
      { id: 'calendar', label: 'Calendar', icon: 'calendar' },
    ],
  },
  {
    label: 'Collaborate',
    items: [
      { id: 'chats', label: 'Chats', icon: 'chats' },
      { id: 'communities', label: 'Communities', icon: 'communities' },
      { id: 'assistant', label: 'AI Assistant', icon: 'assistant' },
    ],
  },
  {
    label: 'Account',
    items: [{ id: 'profile', label: 'Profile', icon: 'profile' }],
  },
]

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

function Sidebar({
  activePage,
  onNavigate,
  onLogout,
  onCloseMobile,
  className = '',
}) {
  const currentPage =
    activePage ||
    Object.keys(routes).find((page) =>
      window.location.pathname.startsWith(routes[page]),
    ) ||
    'dashboard'

  const navigateTo = (page) => {
    if (typeof onCloseMobile === 'function') {
      onCloseMobile()
    }

    if (typeof onNavigate === 'function') {
      onNavigate(page)
      return
    }

    if (routes[page]) {
      window.dispatchEvent(
        new CustomEvent('mindora-navigate', { detail: routes[page] }),
      )
    }
  }

  return (
    <aside
      className={`dashboard-sidebar ${className}`.trim()}
      aria-label="Primary navigation"
    >
      <div className="sidebar-top">
        <a
          className="sidebar-brand"
          href="/dashboard"
          onClick={(event) => {
            event.preventDefault()
            navigateTo('dashboard')
          }}
        >
          <div className="sidebar-brand-icon">M</div>
          <div className="sidebar-brand-text">
            <strong>
              mindora<span>.</span>
            </strong>
            <span>Study atelier</span>
          </div>
        </a>

        {onCloseMobile && (
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>

      <nav className="sidebar-navigation">
        {groups.map((group) => (
          <div className="sidebar-group" key={group.label}>
            <p className="sidebar-group-label">{group.label}</p>
            {group.items.map((item) => {
              const isActive = currentPage === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sidebar-link ${isActive ? 'active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigateTo(item.id)}
                >
                  <span className="sidebar-icon">
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span className="sidebar-label">{item.label}</span>
                  {isActive && <span className="sidebar-active-pip" />}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        {onLogout && (
          <button
            type="button"
            className="sidebar-logout"
            onClick={onLogout}
          >
            <Icon name="logout" size={16} />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </aside>
  )
}

export default Sidebar
