import Icon from '../ui/Icons'
import './RecentActivity.css'

function RecentActivity({
  activities = [],
  loading = false,
  error = '',
  onActivityClick,
}) {
  // ==========================================
  // ACTIVITY ICONS
  // ==========================================

  const getActivityIcon = (type) => {
    switch (type) {
      case 'task':
        return 'check'
      case 'resource':
        return 'resources'
      case 'community':
        return 'communities'
      case 'note':
        return 'notes'
      case 'project':
        return 'projects'
      default:
        return 'sparkles'
    }
  }

  // ==========================================
  // ACTIVITY COLORS
  // ==========================================

  const getActivityColor = (type) => {
    switch (type) {
      case 'task':
        return 'activity-green'
      case 'resource':
        return 'activity-sea'
      case 'community':
        return 'activity-orange'
      case 'note':
        return 'activity-purple'
      case 'project':
        return 'activity-purple'
      default:
        return 'activity-default'
    }
  }

  // ==========================================
  // FORMAT ACTIVITY TIME
  // ==========================================

  const formatTime = (date) => {
    if (!date) return 'Recently'

    const activityDate = new Date(date)

    if (Number.isNaN(activityDate.getTime())) {
      return 'Recently'
    }

    return activityDate.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
  }

  // ==========================================
  // PREPARE ACTIVITIES
  // ==========================================

  const displayedActivities = [...activities]
    .filter(
      (activity) =>
        !['chat', 'friend'].includes(activity.type),
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0),
    )

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="recent-activity">
      <div className="activity-header">
        <div>
          <h2>Recent Activity</h2>
          <p>Your latest workspace updates.</p>
        </div>
      </div>

      {loading ? (
        <div className="activity-loading">
          <div className="activity-loader" />
          <p>Loading your recent activity...</p>
        </div>
      ) : error && displayedActivities.length === 0 ? (
        <div className="activity-empty">
          <div className="activity-empty-icon">
            <Icon name="alert" size={20} />
          </div>

          <h3>Unable to load activity</h3>

          <p>{error}</p>
        </div>
      ) : displayedActivities.length === 0 ? (
        <div className="activity-empty">
          <div className="activity-empty-icon">
            <Icon name="sparkles" size={20} />
          </div>

          <h3>No recent activity</h3>

          <p>
            Your learning activities will appear here as you use Mindora.
          </p>
        </div>
      ) : (
        <div className="activity-list">
          {displayedActivities.map((activity) => (
            <button
              type="button"
              className="activity-item"
              key={activity._id}
              onClick={() => onActivityClick?.(activity)}
              aria-label={activity.title || 'Workspace activity'}
            >
              <div
                className={`activity-icon ${getActivityColor(activity.type)}`}
              >
                <Icon
                  name={getActivityIcon(activity.type)}
                  size={16}
                />
              </div>

              <div className="activity-details">
                <div className="activity-title-row">
                  <h3>{activity.title}</h3>
                </div>

                <p>
                  {activity.description || 'Workspace activity'}
                </p>

                <span className="activity-timestamp">
                  {formatTime(activity.createdAt)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export default RecentActivity