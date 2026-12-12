import { useCallback, useEffect, useState } from 'react'
import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import API_BASE_URL from '../config/api'
import './Projects.css'

const PROJECTS_API = `${API_BASE_URL}/projects`

const STATUS_FILTERS = ['All', 'Planning', 'In Progress', 'Completed']

const initialForm = {
  title: '',
  description: '',
  category: 'Academic',
  technologies: '',
  startDate: new Date().toISOString().slice(0, 10),
  deadline: '',
  status: 'Planning',
  progress: 0,
}

function Projects({ user, onLogout }) {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [form, setForm] = useState(initialForm)
  const [saving, setSaving] = useState(false)

  const token = sessionStorage.getItem('mindoraToken')

  const fetchProjects = useCallback(async () => {
    try {
      const response = await fetch(PROJECTS_API, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load projects.')
      }

      setProjects(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load projects.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProjects()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchProjects])

  const openAddModal = () => {
    setEditingId(null)
    setForm({
      ...initialForm,
      startDate: new Date().toISOString().slice(0, 10),
    })
    setShowModal(true)
  }

  const openEditModal = (project) => {
    setEditingId(project._id)

    setForm({
      title: project.title || '',
      description: project.description || '',
      category: project.category || 'Other',
      technologies: (project.technologies || []).join(', '),
      startDate: project.startDate
        ? new Date(project.startDate).toISOString().slice(0, 10)
        : '',
      deadline: project.deadline
        ? new Date(project.deadline).toISOString().slice(0, 10)
        : '',
      status: project.status || 'Planning',
      progress: project.progress ?? 0,
    })

    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingId(null)
    setForm({
      ...initialForm,
      startDate: new Date().toISOString().slice(0, 10),
    })
  }

  const handleChange = (e) => {
    const { name, value } = e.target

    if (name === 'progress') {
      const progress = Number(value)

      setForm((previous) => ({
        ...previous,
        progress,
        status:
          progress === 0
            ? 'Planning'
            : progress === 100
              ? 'Completed'
              : 'In Progress',
      }))

      return
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleStatusChange = (e) => {
    const status = e.target.value

    setForm((previous) => ({
      ...previous,
      status,
      progress:
        status === 'Planning'
          ? 0
          : status === 'Completed'
            ? 100
            : previous.progress === 0
              ? 1
              : previous.progress,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.title.trim()) {
      setError('Please enter a project title.')
      return
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      technologies: form.technologies
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      startDate: form.startDate,
      deadline: form.deadline || null,
      status: form.status,
      progress: form.status === 'Completed' ? 100 : form.progress,
    }

    try {
      setSaving(true)
      setError('')

      const response = await fetch(
        editingId ? `${PROJECTS_API}/${editingId}` : PROJECTS_API,
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save project.')
      }

      await fetchProjects()
      closeModal()
    } catch (err) {
      setError(err.message || 'Unable to save project.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this project?',
    )

    if (!confirmed) return

    try {
      setError('')

      const response = await fetch(`${PROJECTS_API}/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete project.')
      }

      setProjects((previous) =>
        previous.filter((project) => project._id !== id),
      )
    } catch (err) {
      setError(err.message || 'Unable to delete project.')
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
    } else {
      sessionStorage.removeItem('mindoraToken')
      sessionStorage.removeItem('mindoraUser')
      window.location.href = '/'
    }
  }

  const filteredProjects = projects.filter((project) => {
    const matchesSearch =
      (project.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (project.description || '').toLowerCase().includes(search.toLowerCase())

    const matchesFilter = filter === 'All' || project.status === filter

    return matchesSearch && matchesFilter
  })

  const completedCount = projects.filter(
    (project) => project.status === 'Completed',
  ).length

  const activeCount = projects.filter(
    (project) => project.status === 'In Progress',
  ).length

  const planningCount = projects.filter(
    (project) => project.status === 'Planning',
  ).length

  const formatDate = (date) => {
    if (!date) return 'Not set'

    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <AppShell
      activePage="projects"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <main className="mindora-shell-content projects-content">
        {/* PAGE HEADING */}
        <div className="mindora-page-header projects-heading">
          <div>
            <span className="mindora-eyebrow">WORKSPACE</span>
            <h1>My Projects</h1>
            <p>
              Organize your academic builds, track milestones, and monitor
              progress from planning to launch.
            </p>
          </div>

          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={openAddModal}
          >
            <Icon name="plus" size={16} />
            <span>New Project</span>
          </button>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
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

        {/* PROJECT STATISTICS */}
        <section className="project-stats">
          <div className="project-stat-card">
            <div className="stat-icon total-icon">
              <Icon name="projects" size={18} />
            </div>
            <div>
              <p>Total Projects</p>
              <h2>{projects.length}</h2>
            </div>
          </div>

          <div className="project-stat-card">
            <div className="stat-icon active-icon">
              <Icon name="clock" size={18} />
            </div>
            <div>
              <p>In Progress</p>
              <h2>{activeCount}</h2>
            </div>
          </div>

          <div className="project-stat-card">
            <div className="stat-icon completed-icon">
              <Icon name="check" size={18} />
            </div>
            <div>
              <p>Completed</p>
              <h2>{completedCount}</h2>
            </div>
          </div>

          <div className="project-stat-card">
            <div className="stat-icon planning-icon">
              <Icon name="target" size={18} />
            </div>
            <div>
              <p>Planning</p>
              <h2>{planningCount}</h2>
            </div>
          </div>
        </section>

        {/* SEARCH AND FILTER */}
        <section className="projects-toolbar">
          <div className="projects-search">
            <Icon name="search" size={16} />
            <input
              type="text"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="projects-filter-pills" role="tablist">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={filter === status}
                className={filter === status ? 'active' : ''}
                onClick={() => setFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>
        </section>

        {/* PROJECT LIST */}
        <section className="projects-list-section">
          <div className="projects-list-heading">
            <div>
              <h2>Your Projects</h2>
              <p>
                {filteredProjects.length} project
                {filteredProjects.length !== 1 ? 's' : ''} found
              </p>
            </div>
          </div>

          {loading ? (
            <div className="projects-message">Loading projects...</div>
          ) : filteredProjects.length === 0 ? (
            <div className="projects-empty">
              <div className="empty-icon">
                <Icon name="projects" size={24} />
              </div>

              <h3>
                {projects.length === 0
                  ? 'No projects yet'
                  : 'No matching projects'}
              </h3>

              <p>
                {projects.length === 0
                  ? 'Start by adding your first project to Mindora.'
                  : 'Try changing your search or status filter.'}
              </p>

              {projects.length === 0 && (
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={openAddModal}
                >
                  Create your first project
                </button>
              )}
            </div>
          ) : (
            <div className="projects-grid">
              {filteredProjects.map((project) => (
                <article className="project-card" key={project._id}>
                  <div className="project-card-top">
                    <span className="project-category">
                      {project.category || 'Other'}
                    </span>

                    <div className="project-actions">
                      <button
                        type="button"
                        title="Edit project"
                        aria-label="Edit project"
                        onClick={() => openEditModal(project)}
                      >
                        <Icon name="edit" size={14} />
                      </button>

                      <button
                        type="button"
                        title="Delete project"
                        aria-label="Delete project"
                        className="delete-project-btn"
                        onClick={() => handleDelete(project._id)}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>

                  <h3>{project.title}</h3>

                  <p className="project-description">
                    {project.description || 'No description added yet.'}
                  </p>

                  <div className="project-technologies">
                    {(project.technologies || []).length > 0 ? (
                      project.technologies.map((technology, index) => (
                        <span key={`${technology}-${index}`}>{technology}</span>
                      ))
                    ) : (
                      <span className="tech-empty">No technologies tagged</span>
                    )}
                  </div>

                  <div className="project-progress-heading">
                    <span>Progress</span>
                    <strong>{project.progress || 0}%</strong>
                  </div>

                  <div className="project-progress-track">
                    <div
                      className="project-progress-fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, project.progress || 0),
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="project-card-footer">
                    <span
                      className={`project-status ${project.status
                        ?.toLowerCase()
                        .replace(' ', '-')}`}
                    >
                      {project.status}
                    </span>

                    <span className="project-deadline">
                      <Icon name="calendar" size={12} />
                      Due: {formatDate(project.deadline)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* ADD / EDIT PROJECT MODAL */}
      {showModal && (
        <div className="ui-modal-overlay" onMouseDown={(e) => {
          if (e.target === e.currentTarget) closeModal()
        }}>
          <div className="ui-modal project-modal">
            <div className="project-modal-header">
              <div>
                <span className="mindora-eyebrow">PROJECT WORKSPACE</span>
                <h2>{editingId ? 'Edit Project' : 'Create New Project'}</h2>
                <p>
                  {editingId
                    ? 'Update your project details and progress.'
                    : 'Add details about your new project.'}
                </p>
              </div>

              <button
                type="button"
                className="ui-icon-btn"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="project-form-group">
                <label>Project Title *</label>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="e.g. Mindora Student Platform"
                  maxLength={150}
                  required
                />
              </div>

              <div className="project-form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe your project..."
                  maxLength={2000}
                  rows={3}
                />
              </div>

              <div className="project-form-row">
                <div className="project-form-group">
                  <label>Category</label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                  >
                    <option>Academic</option>
                    <option>Personal</option>
                    <option>Research</option>
                    <option>Development</option>
                    <option>Other</option>
                  </select>
                </div>

                <div className="project-form-group">
                  <label>Status</label>
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleStatusChange}
                  >
                    <option>Planning</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>
                </div>
              </div>

              <div className="project-form-group">
                <label>Technologies</label>
                <input
                  name="technologies"
                  value={form.technologies}
                  onChange={handleChange}
                  placeholder="React, Node.js, MongoDB"
                />
                <small>Separate technologies using commas.</small>
              </div>

              <div className="project-form-row">
                <div className="project-form-group">
                  <label>Start Date</label>
                  <input
                    type="date"
                    name="startDate"
                    value={form.startDate}
                    onChange={handleChange}
                  />
                </div>

                <div className="project-form-group">
                  <label>Deadline</label>
                  <input
                    type="date"
                    name="deadline"
                    value={form.deadline}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="project-form-group">
                <div className="progress-label-row">
                  <label>Project Progress</label>
                  <strong>
                    {form.status === 'Completed' ? 100 : form.progress}%
                  </strong>
                </div>

                <input
                  type="range"
                  name="progress"
                  min="0"
                  max="100"
                  value={form.status === 'Completed' ? 100 : form.progress}
                  onChange={handleChange}
                  disabled={form.status === 'Completed'}
                  className="progress-slider"
                />
              </div>

              <div className="project-modal-actions">
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  onClick={closeModal}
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
                    : editingId
                      ? 'Save Changes'
                      : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  )
}

export default Projects
