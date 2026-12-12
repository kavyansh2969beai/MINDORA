import Icon from '../ui/Icons'
import './WelcomeSection.css'

function WelcomeSection({ user, onNavigate }) {
  const username = user?.username || 'Student'

  const currentHour = new Date().getHours()

  let greeting = 'Good evening'
  if (currentHour < 12) {
    greeting = 'Good morning'
  } else if (currentHour < 17) {
    greeting = 'Good afternoon'
  }

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  return (
    <section className="welcome-section">
      <div className="welcome-content">
        <span className="welcome-date">{formattedDate}</span>

        <h1>
          {greeting}, <em>{username}</em>
        </h1>

        <p>
          Your academic tasks, notes, and study groups are ready. Keep steady
          momentum and make today count.
        </p>
      </div>

      {typeof onNavigate === 'function' && (
        <div className="welcome-quick-actions" aria-label="Quick shortcuts">
          <button
            type="button"
            className="welcome-action-pill"
            onClick={() => onNavigate('notes')}
          >
            <Icon name="notes" size={15} />
            <span>Notes</span>
          </button>

          <button
            type="button"
            className="welcome-action-pill"
            onClick={() => onNavigate('calendar')}
          >
            <Icon name="calendar" size={15} />
            <span>Calendar</span>
          </button>

          <button
            type="button"
            className="welcome-action-pill"
            onClick={() => onNavigate('chats')}
          >
            <Icon name="chats" size={15} />
            <span>Chats</span>
          </button>

          <button
            type="button"
            className="welcome-action-pill welcome-action-pill--accent"
            onClick={() => onNavigate('assistant')}
          >
            <Icon name="assistant" size={15} />
            <span>Ask AI</span>
          </button>
        </div>
      )}
    </section>
  )
}

export default WelcomeSection
