import { useCallback, useEffect, useMemo, useState } from 'react'
import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import './Calendar.css'
import API_BASE_URL from '../config/api'

const TASKS_API = `${API_BASE_URL}/tasks`

const getToken = () => sessionStorage.getItem('mindoraToken')

const getLocalDateKey = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const getTaskDateKey = (date) => {
  if (!date) return ''

  return getLocalDateKey(new Date(date))
}

const formatDate = (date) => {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const getMonthName = (date) => {
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

function Calendar({ user: authenticatedUser, onLogout }) {
  const [user] = useState(() => {
    if (authenticatedUser) return authenticatedUser

    try {
      const storedUser = sessionStorage.getItem('mindoraUser')
      return storedUser ? JSON.parse(storedUser) : null
    } catch (error) {
      console.error('Unable to load user:', error)
      return null
    }
  })

  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)

  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })

  const [selectedDate, setSelectedDate] = useState(() =>
    getLocalDateKey(new Date()),
  )

  const [showTaskForm, setShowTaskForm] = useState(false)
  const [editingTask, setEditingTask] = useState(null)

  const [taskTitle, setTaskTitle] = useState('')
  const [taskDate, setTaskDate] = useState(getLocalDateKey(new Date()))

  const [saving, setSaving] = useState(false)

  const apiRequest = useCallback(async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
        ...options.headers,
      },
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong.')
    }

    return data
  }, [])

  useEffect(() => {
    let cancelled = false

    const fetchTasks = async () => {
      try {
        const data = await apiRequest(TASKS_API)

        if (!cancelled) {
          setTasks(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Calendar tasks error:', error)
          alert(error.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchTasks()

    return () => {
      cancelled = true
    }
  }, [apiRequest])

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth()

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    const startingDay = (firstDay.getDay() + 6) % 7

    const totalDays = Math.ceil((startingDay + lastDay.getDate()) / 7) * 7

    return Array.from({ length: totalDays }, (_, index) => {
      const date = new Date(year, month, index - startingDay + 1)

      return {
        date,
        dateKey: getLocalDateKey(date),
        day: date.getDate(),
        isCurrentMonth: date.getMonth() === month,
      }
    })
  }, [currentMonth])

  const tasksByDate = useMemo(() => {
    const grouped = {}

    tasks.forEach((task) => {
      if (!task.dueDate) return

      const key = getTaskDateKey(task.dueDate)

      if (!grouped[key]) {
        grouped[key] = []
      }

      grouped[key].push(task)
    })

    return grouped
  }, [tasks])

  const selectedTasks = tasksByDate[selectedDate] || []
  const completedTasks = tasks.filter((task) => task.completed).length
  const pendingTasks = tasks.filter((task) => !task.completed).length

  const todayTasks = tasks.filter(
    (task) =>
      task.dueDate &&
      getTaskDateKey(task.dueDate) === getLocalDateKey(new Date()),
  )

  const changeMonth = (direction) => {
    setCurrentMonth((previous) => {
      return new Date(
        previous.getFullYear(),
        previous.getMonth() + direction,
        1,
      )
    })
  }

  const goToToday = () => {
    const today = new Date()

    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1))
    setSelectedDate(getLocalDateKey(today))
  }

  const openCreateForm = () => {
    setEditingTask(null)
    setTaskTitle('')
    setTaskDate(selectedDate)
    setShowTaskForm(true)
  }

  const openEditForm = (task) => {
    setEditingTask(task)
    setTaskTitle(task.title || '')
    setTaskDate(getTaskDateKey(task.dueDate))
    setShowTaskForm(true)
  }

  const closeTaskForm = () => {
    setShowTaskForm(false)
    setEditingTask(null)
    setTaskTitle('')
  }

  const handleSubmitTask = async (event) => {
    event.preventDefault()

    if (!taskTitle.trim() || !taskDate) {
      alert('Please enter a task title and due date.')
      return
    }

    try {
      setSaving(true)

      const dueDate = `${taskDate}T12:00:00.000Z`

      if (editingTask) {
        const data = await apiRequest(`${TASKS_API}/${editingTask._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: taskTitle.trim(),
            dueDate,
          }),
        })

        setTasks((previous) =>
          previous.map((task) =>
            task._id === editingTask._id ? data : task,
          ),
        )
      } else {
        const data = await apiRequest(TASKS_API, {
          method: 'POST',
          body: JSON.stringify({
            title: taskTitle.trim(),
            dueDate,
          }),
        })

        setTasks((previous) => [data, ...previous])
      }

      setSelectedDate(taskDate)
      setCurrentMonth(
        new Date(
          Number(taskDate.slice(0, 4)),
          Number(taskDate.slice(5, 7)) - 1,
          1,
        ),
      )

      closeTaskForm()
    } catch (error) {
      console.error('Task save error:', error)
      alert(error.message)
    } finally {
      setSaving(false)
    }
  }

  const toggleTask = async (task) => {
    try {
      const data = await apiRequest(`${TASKS_API}/${task._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          completed: !task.completed,
        }),
      })

      setTasks((previous) =>
        previous.map((item) => (item._id === task._id ? data : item)),
      )
    } catch (error) {
      console.error('Task update error:', error)
      alert(error.message)
    }
  }

  const deleteTask = async (task) => {
    const confirmed = window.confirm(`Delete "${task.title}"?`)

    if (!confirmed) return

    try {
      await apiRequest(`${TASKS_API}/${task._id}`, {
        method: 'DELETE',
      })

      setTasks((previous) =>
        previous.filter((item) => item._id !== task._id),
      )
    } catch (error) {
      console.error('Task delete error:', error)
      alert(error.message)
    }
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
    if (onLogout) {
      onLogout()
      return
    }

    sessionStorage.removeItem('mindoraToken')
    sessionStorage.removeItem('mindoraUser')
    window.location.href = '/'
  }

  const todayKey = getLocalDateKey(new Date())

  return (
    <AppShell
      activePage="calendar"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <main className="mindora-shell-content calendar-content">
        <div className="mindora-page-header calendar-heading">
          <div>
            <span className="mindora-eyebrow">PLAN YOUR PRODUCTIVITY</span>
            <h1>My Calendar</h1>
            <p>
              Organize your assignment deadlines and stay ahead of your study
              schedule.
            </p>
          </div>

          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={openCreateForm}
          >
            <Icon name="plus" size={16} />
            <span>Add Task</span>
          </button>
        </div>

        {/* Statistics */}
        <div className="calendar-stats">
          <div className="calendar-stat-card">
            <div className="calendar-stat-icon tone-neutral">
              <Icon name="layers" size={18} />
            </div>
            <div>
              <span>Total Tasks</span>
              <strong>{tasks.length}</strong>
            </div>
          </div>

          <div className="calendar-stat-card">
            <div className="calendar-stat-icon tone-accent">
              <Icon name="clock" size={18} />
            </div>
            <div>
              <span>Pending</span>
              <strong>{pendingTasks}</strong>
            </div>
          </div>

          <div className="calendar-stat-card">
            <div className="calendar-stat-icon tone-success">
              <Icon name="check" size={18} />
            </div>
            <div>
              <span>Completed</span>
              <strong>{completedTasks}</strong>
            </div>
          </div>

          <div className="calendar-stat-card">
            <div className="calendar-stat-icon tone-sea">
              <Icon name="sparkles" size={18} />
            </div>
            <div>
              <span>Due Today</span>
              <strong>{todayTasks.length}</strong>
            </div>
          </div>
        </div>

        {/* Calendar Workspace */}
        <div className="calendar-workspace">
          <section className="calendar-panel">
            <div className="calendar-panel-header">
              <div>
                <h2>{getMonthName(currentMonth)}</h2>
                <p>Select any date to inspect or add tasks.</p>
              </div>

              <div className="calendar-navigation">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  title="Previous month"
                  aria-label="Previous month"
                >
                  <Icon name="chevron-left" size={16} />
                </button>

                <button
                  type="button"
                  className="calendar-today-btn"
                  onClick={goToToday}
                >
                  Today
                </button>

                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  title="Next month"
                  aria-label="Next month"
                >
                  <Icon name="chevron-right" size={16} />
                </button>
              </div>
            </div>

            <div className="calendar-weekdays">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>

            <div className="calendar-grid">
              {calendarDays.map((day) => {
                const dayTasks = tasksByDate[day.dateKey] || []

                const isToday = day.dateKey === todayKey
                const isSelected = day.dateKey === selectedDate

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    className={`calendar-day ${
                      !day.isCurrentMonth ? 'outside-month' : ''
                    } ${isToday ? 'today' : ''} ${
                      isSelected ? 'selected' : ''
                    }`}
                    onClick={() => setSelectedDate(day.dateKey)}
                  >
                    <div className="calendar-day-top">
                      <span className="calendar-day-number">{day.day}</span>
                      {dayTasks.length > 0 && (
                        <span className="calendar-day-count">
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

                    {dayTasks.length > 0 && (
                      <div className="calendar-day-pills">
                        {dayTasks.slice(0, 2).map((task) => (
                          <span
                            key={task._id}
                            className={`calendar-task-pill ${
                              task.completed ? 'completed' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                        ))}
                        {dayTasks.length > 2 && (
                          <span className="calendar-more-label">
                            +{dayTasks.length - 2} more
                          </span>
                        )}
                      </div>
                    )}

                    {dayTasks.length > 0 && (
                      <div className="calendar-day-indicators">
                        {dayTasks.slice(0, 3).map((task) => (
                          <span
                            key={task._id}
                            className={`calendar-task-dot ${
                              task.completed ? 'completed' : ''
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="calendar-legend">
              <span>
                <i className="legend-dot pending" />
                Pending
              </span>

              <span>
                <i className="legend-dot completed" />
                Completed
              </span>

              <span>
                <i className="legend-dot today" />
                Today
              </span>
            </div>
          </section>

          {/* Selected Date Tasks */}
          <section className="calendar-task-panel">
            <div className="calendar-task-panel-header">
              <div>
                <span className="calendar-section-label">YOUR SCHEDULE</span>
                <h2>{formatDate(selectedDate)}</h2>
                <p>
                  {selectedTasks.length} task
                  {selectedTasks.length !== 1 ? 's' : ''} scheduled
                </p>
              </div>

              <button
                type="button"
                className="ui-btn ui-btn-secondary ui-btn-sm"
                onClick={openCreateForm}
              >
                <Icon name="plus" size={14} />
                <span>New</span>
              </button>
            </div>

            {loading ? (
              <div className="calendar-empty">Loading tasks...</div>
            ) : selectedTasks.length === 0 ? (
              <div className="calendar-empty">
                <div className="calendar-empty-icon">
                  <Icon name="calendar" size={20} />
                </div>

                <h3>No tasks scheduled</h3>

                <p>Enjoy some free time or add a task for this date.</p>

                <button
                  type="button"
                  className="ui-btn ui-btn-secondary ui-btn-sm"
                  onClick={openCreateForm}
                >
                  <Icon name="plus" size={14} />
                  <span>Add a task</span>
                </button>
              </div>
            ) : (
              <div className="calendar-task-list">
                {selectedTasks.map((task) => (
                  <article
                    key={task._id}
                    className={`calendar-task-card ${
                      task.completed ? 'task-completed' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className={`calendar-task-check ${
                        task.completed ? 'checked' : ''
                      }`}
                      onClick={() => toggleTask(task)}
                      aria-label={
                        task.completed
                          ? 'Mark as pending'
                          : 'Mark as completed'
                      }
                      title={
                        task.completed
                          ? 'Mark as pending'
                          : 'Mark as completed'
                      }
                    >
                      {task.completed && (
                        <Icon name="check" size={13} strokeWidth={2.5} />
                      )}
                    </button>

                    <div className="calendar-task-details">
                      <h3>{task.title}</h3>
                      <span
                        className={`calendar-status-badge ${
                          task.completed ? 'is-done' : 'is-pending'
                        }`}
                      >
                        {task.completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>

                    <div className="calendar-task-actions">
                      <button
                        type="button"
                        onClick={() => openEditForm(task)}
                        title="Edit task"
                        aria-label="Edit task"
                      >
                        <Icon name="edit" size={15} />
                      </button>

                      <button
                        type="button"
                        className="delete"
                        onClick={() => deleteTask(task)}
                        title="Delete task"
                        aria-label="Delete task"
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Create / Edit task modal */}
      {showTaskForm && (
        <div
          className="ui-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeTaskForm()
            }
          }}
        >
          <form
            className="ui-modal calendar-task-modal"
            onSubmit={handleSubmitTask}
          >
            <div className="calendar-modal-header">
              <div>
                <span className="calendar-section-label">MINDORA PLANNER</span>
                <h2>{editingTask ? 'Edit Task' : 'Create New Task'}</h2>
              </div>

              <button
                type="button"
                className="ui-icon-btn"
                onClick={closeTaskForm}
                aria-label="Close modal"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="calendar-form-group">
              <label htmlFor="calendar-task-title">Task title</label>

              <input
                id="calendar-task-title"
                type="text"
                placeholder="e.g. Complete Java assignment"
                value={taskTitle}
                onChange={(event) => setTaskTitle(event.target.value)}
                maxLength={150}
                required
                autoFocus
              />
            </div>

            <div className="calendar-form-group">
              <label htmlFor="calendar-task-date">Due date</label>

              <input
                id="calendar-task-date"
                type="date"
                value={taskDate}
                onChange={(event) => setTaskDate(event.target.value)}
                required
              />
            </div>

            <div className="calendar-modal-actions">
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={closeTaskForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="ui-btn ui-btn-primary"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingTask
                    ? 'Update Task'
                    : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  )
}

export default Calendar
