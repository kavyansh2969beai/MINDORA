import { useEffect, useState } from 'react'

import AppShell from '../components/layout/AppShell'
import WelcomeSection from '../components/dashboard/WelcomeSection'
import StatsCards from '../components/dashboard/StatsCards'
import UpcomingTasks from '../components/dashboard/UpcomingTasks'
import RecentResources from '../components/dashboard/RecentResources'
import RecentActivity from '../components/dashboard/RecentActivity'
import Notifications from '../components/dashboard/Notifications'
import API_BASE_URL from '../config/api'
import socket, { connectSocket } from '../utils/socket'

import './Dashboard.css'

const TASKS_API = `${API_BASE_URL}/tasks`
const RESOURCES_API = `${API_BASE_URL}/resources`
const ACTIVITIES_API = `${API_BASE_URL}/activities`

const getStoredUser = () => {
  try {
    return (
      JSON.parse(sessionStorage.getItem('mindoraUser')) || {
        username: 'Student',
      }
    )
  } catch {
    return { username: 'Student' }
  }
}

function Dashboard({ user: authenticatedUser, onLogout }) {
  const user = authenticatedUser || getStoredUser()

  const [tasks, setTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(true)
  const [taskError, setTaskError] = useState('')

  const [resources, setResources] = useState([])
  const [resourcesLoading, setResourcesLoading] = useState(true)
  const [resourcesError, setResourcesError] = useState('')

  const [activities, setActivities] = useState([])
  const [activitiesLoading, setActivitiesLoading] = useState(true)
  const [activitiesError, setActivitiesError] = useState('')

  const getHeaders = () => {
    const token = sessionStorage.getItem('mindoraToken')

    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }
  }

  // ==========================================
  // FETCH TASKS
  // ==========================================

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        setTasksLoading(true)
        setTaskError('')

        const response = await fetch(TASKS_API, {
          method: 'GET',
          headers: getHeaders(),
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load tasks.')
        }

        setTasks(Array.isArray(data) ? data : [])
      } catch (error) {
        setTaskError(error.message)
      } finally {
        setTasksLoading(false)
      }
    }

    fetchTasks()
  }, [])

  // ==========================================
  // FETCH RECENTLY VIEWED RESOURCES
  // ==========================================

  useEffect(() => {
    let isMounted = true

    const fetchResources = async () => {
      try {
        setResourcesLoading(true)
        setResourcesError('')

        const response = await fetch(
          `${RESOURCES_API}?recentlyViewed=true`,
          {
            method: 'GET',
            headers: getHeaders(),
          },
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load resources.')
        }

        if (!isMounted) return

        // Backend already sorts these by lastViewedAt.
        setResources(Array.isArray(data) ? data : [])
      } catch (error) {
        if (isMounted) {
          setResourcesError(error.message)
        }
      } finally {
        if (isMounted) {
          setResourcesLoading(false)
        }
      }
    }

    fetchResources()

    return () => {
      isMounted = false
    }
  }, [])

  // ==========================================
  // UPDATE RESOURCE AFTER PREVIEW
  // ==========================================

  const handleResourceViewed = (resourceId) => {
    const viewedAt = new Date().toISOString()

    setResources((previous) => {
      const updatedResources = previous.map((resource) =>
        resource._id === resourceId
          ? { ...resource, lastViewedAt: viewedAt }
          : resource,
      )

      return updatedResources.sort(
        (a, b) =>
          new Date(b.lastViewedAt || 0) -
          new Date(a.lastViewedAt || 0),
      )
    })
  }

  // ==========================================
  // FETCH RECENT ACTIVITIES
  // ==========================================

  useEffect(() => {
    let isMounted = true

    const fetchActivities = async () => {
      try {
        setActivitiesLoading(true)
        setActivitiesError('')

        const response = await fetch(`${ACTIVITIES_API}?limit=30`, {
          method: 'GET',
          headers: getHeaders(),
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.message || 'Unable to load recent activities.',
          )
        }

        if (!isMounted) return

        const fetchedActivities = Array.isArray(data.activities)
          ? data.activities
          : []

        setActivities((previous) => {
          const combined = [...fetchedActivities, ...previous]

          const uniqueActivities = Array.from(
            new Map(
              combined.map((activity) => [activity._id, activity]),
            ).values(),
          )

          return uniqueActivities
            .sort(
              (a, b) =>
                new Date(b.createdAt || 0) -
                new Date(a.createdAt || 0),
            )
            .slice(0, 30)
        })
      } catch (error) {
        if (isMounted) {
          setActivitiesError(error.message)
        }
      } finally {
        if (isMounted) {
          setActivitiesLoading(false)
        }
      }
    }

    fetchActivities()

    return () => {
      isMounted = false
    }
  }, [])

  // ==========================================
  // REAL-TIME ACTIVITY LISTENER
  // ==========================================

  useEffect(() => {
    connectSocket()

    const handleNewActivity = (newActivity) => {
      if (!newActivity?._id) return

      setActivities((previous) => {
        const alreadyExists = previous.some(
          (activity) => activity._id === newActivity._id,
        )

        if (alreadyExists) {
          return previous
        }

        return [newActivity, ...previous]
          .sort(
            (a, b) =>
              new Date(b.createdAt || 0) -
              new Date(a.createdAt || 0),
          )
          .slice(0, 30)
      })
    }

    socket.on('new_activity', handleNewActivity)

    return () => {
      socket.off('new_activity', handleNewActivity)
    }
  }, [])

  // ==========================================
  // NAVIGATION
  // ==========================================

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
        new CustomEvent('mindora-navigate', {
          detail: routes[page],
        }),
      )
    }
  }

  // ==========================================
  // ACTIVITY NAVIGATION
  // ==========================================

  const handleActivityClick = (activity) => {
    if (!activity) return

    if (activity.target) {
      window.dispatchEvent(
        new CustomEvent('mindora-navigate', {
          detail: activity.target,
        }),
      )
      return
    }

    const fallbackRoutes = {
      task: '/calendar',
      resource: '/resources',
      community: '/communities',
      note: '/notes',
      project: '/projects',
    }

    const destination = fallbackRoutes[activity.type]

    if (destination) {
      window.dispatchEvent(
        new CustomEvent('mindora-navigate', {
          detail: destination,
        }),
      )
    }
  }

  // ==========================================
  // ADD TASK
  // ==========================================

  const handleAddTask = async (newTask) => {
    try {
      setTaskError('')

      const response = await fetch(TASKS_API, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          title: newTask.title,
          dueDate: newTask.dueDate,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to add task.')
      }

      setTasks((previous) => [data, ...previous])

      return true
    } catch (error) {
      setTaskError(error.message)
      return false
    }
  }

  // ==========================================
  // COMPLETE OR REOPEN TASK
  // ==========================================

  const handleToggleTask = async (taskId) => {
    const task = tasks.find(
      (item) => (item._id || item.id) === taskId,
    )

    if (!task) return

    try {
      setTaskError('')

      const response = await fetch(`${TASKS_API}/${taskId}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({
          completed: !task.completed,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update task.')
      }

      setTasks((previous) =>
        previous.map((item) =>
          (item._id || item.id) === taskId ? data : item,
        ),
      )
    } catch (error) {
      setTaskError(error.message)
    }
  }

  // ==========================================
  // DELETE TASK
  // ==========================================

  const handleDeleteTask = async (taskId) => {
    try {
      setTaskError('')

      const response = await fetch(`${TASKS_API}/${taskId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete task.')
      }

      setTasks((previous) =>
        previous.filter(
          (task) => (task._id || task.id) !== taskId,
        ),
      )
    } catch (error) {
      setTaskError(error.message)
    }
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    if (onLogout) {
      onLogout()
      return
    }

    sessionStorage.removeItem('mindoraUser')
    sessionStorage.removeItem('mindoraToken')

    window.location.href = '/'
  }

  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================

  const completedTasks = tasks.filter(
    (task) => task.completed,
  ).length

  const pendingTasks = tasks.filter(
    (task) => !task.completed,
  ).length

  const stats = {
    totalTasks: tasks.length,
    completedTasks,
    pendingTasks,
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <AppShell
      activePage="dashboard"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <main className="mindora-shell-content dashboard-content">
        <WelcomeSection user={user} onNavigate={handleNavigate} />

        <StatsCards stats={stats} />

        {taskError && (
          <div className="ui-alert ui-alert--error">
            <span>{taskError}</span>
          </div>
        )}

        <div className="dashboard-grid">
          {/* LEFT COLUMN: Tasks followed by Resources */}
          <div className="dashboard-grid-main">
            <UpcomingTasks
              tasks={tasks}
              loading={tasksLoading}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
            />

            {resourcesError && (
              <div className="ui-alert ui-alert--error">
                <span>{resourcesError}</span>
              </div>
            )}

            <RecentResources
              resources={resources}
              loading={resourcesLoading}
              onViewAll={() => handleNavigate('resources')}
              onResourceViewed={handleResourceViewed}
            />
          </div>

          {/* RIGHT COLUMN: Notifications and Recent Activity */}
          <div className="dashboard-grid-side">
            <Notifications onNavigate={handleNavigate} />

            <RecentActivity
              activities={activities}
              loading={activitiesLoading}
              error={activitiesError}
              onActivityClick={handleActivityClick}
            />
          </div>
        </div>
      </main>
    </AppShell>
  )
}

export default Dashboard