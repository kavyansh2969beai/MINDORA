import Icon from '../ui/Icons'
import './StatsCards.css'

function StatsCards({ stats = {} }) {
  const totalTasks = stats.totalTasks || 0
  const completedTasks = stats.completedTasks || 0
  const pendingTasks = stats.pendingTasks || 0

  const progress =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  return (
    <section className="stats-section" aria-label="Study task summary">
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Tasks</span>
            <span className="stat-badge stat-badge--neutral">
              <Icon name="layers" size={15} />
            </span>
          </div>
          <strong className="stat-value">{totalTasks}</strong>
          <span className="stat-caption">Across your schedule</span>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Completed</span>
            <span className="stat-badge stat-badge--success">
              <Icon name="check" size={15} />
            </span>
          </div>
          <strong className="stat-value stat-success">{completedTasks}</strong>
          <span className="stat-caption">Finished items</span>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Pending</span>
            <span className="stat-badge stat-badge--warning">
              <Icon name="clock" size={15} />
            </span>
          </div>
          <strong className="stat-value stat-warning">{pendingTasks}</strong>
          <span className="stat-caption">Awaiting completion</span>
        </div>

        <div className="stat-card stat-progress">
          <div className="progress-heading">
            <span className="stat-label">Study Progress</span>
            <strong className="progress-percent">{progress}%</strong>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          <span className="stat-caption">
            {totalTasks === 0
              ? 'Add a task to track progress'
              : `${completedTasks} of ${totalTasks} tasks complete`}
          </span>
        </div>
      </div>
    </section>
  )
}

export default StatsCards
