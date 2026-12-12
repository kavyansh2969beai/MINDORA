import { useState } from 'react'
import Icon from '../ui/Icons'
import './UpcomingTasks.css'

function UpcomingTasks({
  tasks = [],
  loading = false,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}) {
  const [taskTitle, setTaskTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [activeTab, setActiveTab] = useState('pending')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!taskTitle.trim() || !dueDate || saving) return

    setSaving(true)

    try {
      const success = await onAddTask({
        title: taskTitle.trim(),
        dueDate,
      })

      if (success) {
        setTaskTitle('')
        setDueDate('')
      }
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (date) => {
    if (!date) return 'No deadline'

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Invalid date'
    }

    return parsedDate.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const getDueState = (date, completed) => {
    if (!date || completed) return 'normal'
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const due = new Date(date)
    due.setHours(0, 0, 0, 0)
    if (due < today) return 'overdue'
    if (due.getTime() === today.getTime()) return 'today'
    return 'normal'
  }

  const pendingTasks = tasks.filter((task) => !task.completed)
  const completedTasks = tasks.filter((task) => task.completed)

  const visibleTasks =
    activeTab === 'pending' ? pendingTasks : completedTasks

  return (
    <section className="upcoming-tasks">
      <div className="tasks-header">
        <div>
          <h2>Upcoming Tasks</h2>
          <p>
            Add assignments, track due dates, and check off completed study
            items.
          </p>
        </div>

        <div className="task-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pending'}
            className={activeTab === 'pending' ? 'active' : ''}
            onClick={() => setActiveTab('pending')}
          >
            Pending <span>{pendingTasks.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'completed'}
            className={activeTab === 'completed' ? 'active' : ''}
            onClick={() => setActiveTab('completed')}
          >
            Completed <span>{completedTasks.length}</span>
          </button>
        </div>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Add a study task or assignment..."
          value={taskTitle}
          onChange={(event) => setTaskTitle(event.target.value)}
          maxLength={150}
          required
        />

        <input
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          aria-label="Task due date"
          required
        />

        <button type="submit" disabled={saving}>
          <Icon name="plus" size={16} />
          <span>{saving ? 'Saving...' : 'Add task'}</span>
        </button>
      </form>

      <div className="task-list">
        {loading ? (
          <div className="empty-tasks">
            <span className="empty-tasks-icon">
              <Icon name="clock" size={18} />
            </span>
            <p>Loading your tasks...</p>
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="empty-tasks">
            <span className="empty-tasks-icon">
              <Icon name="check" size={18} />
            </span>
            <p>
              {activeTab === 'pending'
                ? 'No pending tasks. You are all caught up!'
                : 'No completed tasks yet.'}
            </p>
          </div>
        ) : (
          visibleTasks.map((task) => {
            const taskId = task._id || task.id
            const dueState = getDueState(task.dueDate, task.completed)

            return (
              <div
                className={`task-item ${task.completed ? 'completed' : ''}`}
                key={taskId}
              >
                <button
                  type="button"
                  className={`task-checkbox ${task.completed ? 'checked' : ''}`}
                  onClick={() => onToggleTask(taskId)}
                  aria-label={task.completed ? 'Reopen task' : 'Complete task'}
                >
                  {task.completed && <Icon name="check" size={13} strokeWidth={2.5} />}
                </button>

                <div className="task-details">
                  <strong>{task.title}</strong>
                  <div className="task-meta-row">
                    <span>Due {formatDate(task.dueDate)}</span>
                    {dueState === 'overdue' && (
                      <span className="task-badge task-badge--overdue">Overdue</span>
                    )}
                    {dueState === 'today' && (
                      <span className="task-badge task-badge--today">Due today</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className="delete-task-button"
                  onClick={() => onDeleteTask(taskId)}
                  aria-label="Delete task"
                  title="Delete task"
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}

export default UpcomingTasks
