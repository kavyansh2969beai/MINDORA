import { useCallback, useEffect, useState } from 'react'
import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import API_BASE_URL, { API_ORIGIN } from '../config/api'
import './Communities.css'

const COMMUNITIES_API = `${API_BASE_URL}/communities`

const categories = [
  'AI & Machine Learning',
  'Programming & Development',
  'Data Structures & Algorithms',
  'Web Development',
  'Database Management',
  'Study & Exam Preparation',
  'Other',
]

const getToken = () => sessionStorage.getItem('mindoraToken')

const formatDate = (date) => {
  if (!date) return ''

  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const getInitial = (name) => name?.charAt(0)?.toUpperCase() || 'S'

function Communities({ user: authenticatedUser, onLogout }) {
  const [user] = useState(() => {
    if (authenticatedUser) return authenticatedUser

    try {
      const storedUser = sessionStorage.getItem('mindoraUser')
      return storedUser ? JSON.parse(storedUser) : null
    } catch {
      return null
    }
  })

  const [communities, setCommunities] = useState([])
  const [selectedCommunity, setSelectedCommunity] = useState(null)

  const [loading, setLoading] = useState(true)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showPostForm, setShowPostForm] = useState(false)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [sortBy, setSortBy] = useState('newest')
  const [activeTab, setActiveTab] = useState('discover')

  const [communityForm, setCommunityForm] = useState({
    name: '',
    description: '',
    category: 'AI & Machine Learning',
  })

  const [postContent, setPostContent] = useState('')
  const [postAttachment, setPostAttachment] = useState(null)
  const [attachmentUrls, setAttachmentUrls] = useState({})
  const [commentInputs, setCommentInputs] = useState({})
  const [expandedComments, setExpandedComments] = useState({})

  const currentUserId = user?._id || user?.id || user?.userId

  // ==========================================
  // MODAL CONTROLS
  // ==========================================

  useEffect(() => {
    if (!showCreateForm && !showPostForm) return

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setShowCreateForm(false)
        setShowPostForm(false)
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleEscape)

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleEscape)
    }
  }, [showCreateForm, showPostForm])

  const closeCreateModal = () => {
    if (submitting) return
    setShowCreateForm(false)
  }

  const closePostModal = () => {
    if (submitting) return

    setShowPostForm(false)
    setPostContent('')
    setPostAttachment(null)

    const input = document.getElementById('community-post-attachment')
    if (input) input.value = ''
  }

  const isMember = useCallback(
    (community) => {
      if (!community) return false

      if (typeof community.isMember === 'boolean') {
        return community.isMember
      }

      return (
        community.members?.some((member) => {
          const memberId = member?._id || member
          return String(memberId) === String(currentUserId)
        }) || false
      )
    },
    [currentUserId],
  )

  const isAdmin = useCallback(
    (community) => {
      if (!community) return false

      if (typeof community.isAdmin === 'boolean') {
        return community.isAdmin
      }

      return (
        community.admins?.some((admin) => {
          const adminId = admin?._id || admin
          return String(adminId) === String(currentUserId)
        }) || false
      )
    },
    [currentUserId],
  )

  const isCreator = useCallback(
    (community) => {
      if (!community) return false

      const creatorId = community.createdBy?._id || community.createdBy
      return String(creatorId) === String(currentUserId)
    },
    [currentUserId],
  )

  const isPostLiked = useCallback(
    (post) => {
      return (
        post.likes?.some((like) => {
          const likeId = like?._id || like
          return String(likeId) === String(currentUserId)
        }) || false
      )
    },
    [currentUserId],
  )

  // ==========================================
  // API REQUEST
  // ==========================================

  const apiRequest = useCallback(async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${getToken()}`,
        ...(options.body && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...options.headers,
      },
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong.')
    }

    return data
  }, [])

  // ==========================================
  // FETCH COMMUNITIES
  // ==========================================

  const fetchCommunities = useCallback(async () => {
    const params = new URLSearchParams()

    if (searchTerm.trim()) {
      params.append('name', searchTerm.trim())
    }

    if (selectedCategory !== 'All') {
      params.append('category', selectedCategory)
    }

    if (sortBy) {
      params.append('sort', sortBy)
    }

    const query = params.toString()

    const data = await apiRequest(
      `${COMMUNITIES_API}${query ? `?${query}` : ''}`,
    )

    const list = Array.isArray(data) ? data : data.communities || []
    setCommunities(list)

    return list
  }, [apiRequest, searchTerm, selectedCategory, sortBy])

  useEffect(() => {
    let active = true

    const loadCommunities = async () => {
      try {
        setLoading(true)

        await fetchCommunities()

        if (active) {
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load communities.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    const timer = setTimeout(loadCommunities, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [fetchCommunities])

  // ==========================================
  // COMMUNITY DETAILS
  // ==========================================

  const fetchCommunityDetails = async (communityId) => {
    setDetailsLoading(true)
    setError('')

    try {
      const data = await apiRequest(`${COMMUNITIES_API}/${communityId}`)
      const community = data.community || data

      setSelectedCommunity(community)
      setActiveTab('details')
      setShowPostForm(false)
      setExpandedComments({})
    } catch (err) {
      setError(err.message || 'Unable to load community.')
    } finally {
      setDetailsLoading(false)
    }
  }

  const refreshSelectedCommunity = async () => {
    if (!selectedCommunity?._id) return

    const data = await apiRequest(
      `${COMMUNITIES_API}/${selectedCommunity._id}`,
    )

    const community = data.community || data

    setSelectedCommunity(community)

    return community
  }

  // ==========================================
  // LOAD POST ATTACHMENTS
  // ==========================================

  useEffect(() => {
    let active = true
    const createdUrls = {}

    const loadAttachments = async () => {
      if (!selectedCommunity?._id || !isMember(selectedCommunity)) {
        setAttachmentUrls({})
        return
      }

      const posts = selectedCommunity.posts || []
      const attachmentPosts = posts.filter((post) => post.attachment?.url)

      if (attachmentPosts.length === 0) {
        setAttachmentUrls({})
        return
      }

      try {
        const results = await Promise.all(
          attachmentPosts.map(async (post) => {
            const attachmentUrl = post.attachment.url

            const fileUrl =
              attachmentUrl.startsWith('http') ||
              attachmentUrl.startsWith('data:')
              ? attachmentUrl
              : `${API_ORIGIN}${attachmentUrl.startsWith('/') ? '' : '/'}${attachmentUrl}`

            const response = await fetch(fileUrl, {
            headers: {
            Authorization: `Bearer ${getToken()}`,
            },
            })

            if (!response.ok) {
              throw new Error('Unable to load a community attachment.')
            }

            const blob = await response.blob()

            return [post._id, URL.createObjectURL(blob)]
          }),
        )

        if (!active) {
          results.forEach(([, url]) => URL.revokeObjectURL(url))
          return
        }

        results.forEach(([postId, url]) => {
          createdUrls[postId] = url
        })

        setAttachmentUrls({ ...createdUrls })
      } catch {
        if (active) {
          setAttachmentUrls({})
        }
      }
    }

    loadAttachments()

    return () => {
      active = false

      Object.values(createdUrls).forEach((url) => {
        URL.revokeObjectURL(url)
      })
    }
  }, [selectedCommunity, isMember])

  // ==========================================
  // CREATE COMMUNITY
  // ==========================================

  const handleCreateCommunity = async (event) => {
    event.preventDefault()

    setError('')
    setSuccess('')
    setSubmitting(true)

    try {
      const data = await apiRequest(COMMUNITIES_API, {
        method: 'POST',
        body: JSON.stringify(communityForm),
      })

      setCommunityForm({
        name: '',
        description: '',
        category: 'AI & Machine Learning',
      })

      setShowCreateForm(false)
      setSuccess('Community created successfully!')

      await fetchCommunities()

      const newCommunity = data.community || data

      if (newCommunity._id) {
        await fetchCommunityDetails(newCommunity._id)
      }
    } catch (err) {
      setError(err.message || 'Unable to create community.')
    } finally {
      setSubmitting(false)
    }
  }

  // ==========================================
  // JOIN COMMUNITY
  // ==========================================

  const handleJoinCommunity = async (community) => {
    setError('')
    setSuccess('')

    try {
      await apiRequest(`${COMMUNITIES_API}/${community._id}/join`, {
        method: 'POST',
      })

      setSuccess('You joined the community successfully!')

      await fetchCommunities()

      if (selectedCommunity?._id === community._id) {
        await refreshSelectedCommunity()
      } else {
        await fetchCommunityDetails(community._id)
      }
    } catch (err) {
      setError(err.message || 'Unable to join community.')
    }
  }

  // ==========================================
  // LEAVE COMMUNITY
  // ==========================================

  const handleLeaveCommunity = async (community) => {
    if (isCreator(community)) {
      setError('The community creator cannot leave their own community.')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to leave "${community.name}"?`,
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await apiRequest(`${COMMUNITIES_API}/${community._id}/leave`, {
        method: 'POST',
      })

      setSuccess('You left the community successfully.')

      await fetchCommunities()

      if (selectedCommunity?._id === community._id) {
        const updatedCommunity = await refreshSelectedCommunity()

        setShowPostForm(false)
        setPostContent('')
        setPostAttachment(null)
        setCommentInputs({})
        setExpandedComments({})

        if (updatedCommunity && !isMember(updatedCommunity)) {
          setShowPostForm(false)
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to leave community.')
    }
  }

  // ==========================================
  // CREATE POST
  // ==========================================

  const handleCreatePost = async (event) => {
    event.preventDefault()

    if (!selectedCommunity || !isAdmin(selectedCommunity)) {
      setError('Only community admins can publish posts.')
      return
    }

    if (!postContent.trim()) return

    setError('')
    setSuccess('')
    setSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('content', postContent.trim())

      if (postAttachment) {
        formData.append('attachment', postAttachment)
      }

      await apiRequest(
        `${COMMUNITIES_API}/${selectedCommunity._id}/posts`,
        {
          method: 'POST',
          body: formData,
        },
      )

      setPostContent('')
      setPostAttachment(null)
      setShowPostForm(false)

      const input = document.getElementById('community-post-attachment')
      if (input) input.value = ''

      setSuccess('Your post was published!')

      await refreshSelectedCommunity()
      await fetchCommunities()
    } catch (err) {
      setError(err.message || 'Unable to create post.')
    } finally {
      setSubmitting(false)
    }
  }

  // ==========================================
  // LIKE POST
  // ==========================================

  const handleLikePost = async (postId) => {
    if (!isMember(selectedCommunity)) {
      setError('Join this community to like posts.')
      return
    }

    setError('')

    try {
      await apiRequest(
        `${COMMUNITIES_API}/${selectedCommunity._id}/posts/${postId}/like`,
        { method: 'POST' },
      )

      await refreshSelectedCommunity()
    } catch (err) {
      setError(err.message || 'Unable to update like.')
    }
  }

  // ==========================================
  // ADD COMMENT
  // ==========================================

  const handleAddComment = async (event, postId) => {
    event.preventDefault()

    if (!isMember(selectedCommunity)) {
      setError('Join this community to comment on posts.')
      return
    }

    const content = commentInputs[postId]?.trim()

    if (!content) return

    setError('')

    try {
      await apiRequest(
        `${COMMUNITIES_API}/${selectedCommunity._id}/posts/${postId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ content }),
        },
      )

      setCommentInputs((previous) => ({
        ...previous,
        [postId]: '',
      }))

      setExpandedComments((previous) => ({
        ...previous,
        [postId]: true,
      }))

      await refreshSelectedCommunity()
    } catch (err) {
      setError(err.message || 'Unable to add comment.')
    }
  }

  const toggleComments = (postId) => {
    setExpandedComments((previous) => ({
      ...previous,
      [postId]: !previous[postId],
    }))
  }

  // ==========================================
  // DELETE POST
  // ==========================================

  const handleDeletePost = async (postId) => {
    if (!isAdmin(selectedCommunity)) {
      setError('Only community admins can delete posts.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this post?',
    )

    if (!confirmed) return

    setError('')

    try {
      await apiRequest(
        `${COMMUNITIES_API}/${selectedCommunity._id}/posts/${postId}`,
        { method: 'DELETE' },
      )

      setSuccess('Post deleted successfully.')

      setExpandedComments((previous) => {
        const updated = { ...previous }
        delete updated[postId]
        return updated
      })

      await refreshSelectedCommunity()
      await fetchCommunities()
    } catch (err) {
      setError(err.message || 'Unable to delete post.')
    }
  }

  // ==========================================
  // REMOVE MEMBER
  // ==========================================

  const handleRemoveMember = async (member) => {
    if (!isAdmin(selectedCommunity)) {
      setError('Only community admins can manage members.')
      return
    }

    const memberId = member?._id || member

    const confirmed = window.confirm(
      'Are you sure you want to remove this member?',
    )

    if (!confirmed) return

    setError('')

    try {
      await apiRequest(
        `${COMMUNITIES_API}/${selectedCommunity._id}/members/${memberId}`,
        { method: 'DELETE' },
      )

      setSuccess('Member removed successfully.')

      await refreshSelectedCommunity()
      await fetchCommunities()
    } catch (err) {
      setError(err.message || 'Unable to remove member.')
    }
  }

  // ==========================================
  // DELETE COMMUNITY
  // ==========================================

  const handleDeleteCommunity = async () => {
    if (!isCreator(selectedCommunity)) {
      setError('Only the community creator can delete this community.')
      return
    }

    const confirmed = window.confirm(
      `Permanently delete "${selectedCommunity.name}"?`,
    )

    if (!confirmed) return

    setError('')

    try {
      await apiRequest(`${COMMUNITIES_API}/${selectedCommunity._id}`, {
        method: 'DELETE',
      })

      setSelectedCommunity(null)
      setActiveTab('discover')
      setShowPostForm(false)
      setExpandedComments({})
      setSuccess('Community deleted successfully.')

      await fetchCommunities()
    } catch (err) {
      setError(err.message || 'Unable to delete community.')
    }
  }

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

  const handleLogout = () => {
    if (onLogout) {
      onLogout()
    } else {
      sessionStorage.removeItem('mindoraToken')
      sessionStorage.removeItem('mindoraUser')
      window.location.href = '/'
    }
  }

  const handleBackToDiscover = () => {
    setSelectedCommunity(null)
    setActiveTab('discover')
    setShowPostForm(false)
    setPostContent('')
    setPostAttachment(null)
    setCommentInputs({})
    setExpandedComments({})
    setError('')
    setSuccess('')
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <AppShell
      activePage="communities"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <main className="mindora-shell-content communities-content">

        {/* ALERTS */}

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

        {success && (
          <div className="ui-alert ui-alert--success">
            <span>{success}</span>

            <button
              type="button"
              className="ui-alert-close"
              onClick={() => setSuccess('')}
              aria-label="Dismiss message"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        )}

        {/* =====================================
            DISCOVERY PAGE
        ===================================== */}

        {activeTab === 'discover' && (
          <>
            <section className="communities-hero">
              <div className="communities-hero-text">
                <span className="mindora-eyebrow">
                  CONNECT · COLLABORATE · GROW
                </span>

                <h1>
                  Find your <em>learning community.</em>
                </h1>

                <p>
                  Connect with students who share your subjects and curiosity.
                  Discuss ideas, share study decks, and learn together.
                </p>

                <div className="communities-hero-stats">
                  <div>
                    <strong>{communities.length}</strong>
                    <span>Communities</span>
                  </div>

                  <div>
                    <strong>
                      {communities.reduce(
                        (total, community) =>
                          total + (community.memberCount || 0),
                        0,
                      )}
                    </strong>
                    <span>Total Members</span>
                  </div>
                </div>
              </div>

              <div className="communities-hero-badge" aria-hidden="true">
                <Icon name="communities" size={44} />
              </div>
            </section>

            {/* PAGE HEADING */}

            <section className="communities-heading">
              <div>
                <h2>Explore Communities</h2>
                <p>
                  Discover study groups that match your academic goals.
                </p>
              </div>

              <button
                type="button"
                className="ui-btn ui-btn-primary"
                onClick={() => setShowCreateForm(true)}
              >
                <Icon name="plus" size={16} />
                <span>Create Community</span>
              </button>
            </section>

            {/* CREATE COMMUNITY MODAL */}

            {showCreateForm && (
              <div
                className="community-modal-overlay"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) {
                    closeCreateModal()
                  }
                }}
              >
                <section
                  className="community-modal community-create-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="create-community-title"
                >
                  <div className="community-modal-header">
                    <div>
                      <span className="mindora-eyebrow">
                        BUILD YOUR COMMUNITY
                      </span>

                      <h2 id="create-community-title">
                        Create a Community
                      </h2>

                      <p>
                        Start a space where students can learn together.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="ui-icon-btn community-modal-close"
                      onClick={closeCreateModal}
                      aria-label="Close modal"
                      disabled={submitting}
                    >
                      <Icon name="close" size={19} />
                    </button>
                  </div>

                  <form onSubmit={handleCreateCommunity}>
                    <div className="community-form-grid">
                      <div className="community-form-group">
                        <label htmlFor="community-name">
                          Community Name *
                        </label>

                        <input
                          id="community-name"
                          type="text"
                          value={communityForm.name}
                          onChange={(event) =>
                            setCommunityForm((previous) => ({
                              ...previous,
                              name: event.target.value,
                            }))
                          }
                          placeholder="e.g. Java Programming"
                          minLength="3"
                          maxLength="50"
                          required
                          autoFocus
                        />
                      </div>

                      <div className="community-form-group">
                        <label htmlFor="community-category">
                          Category *
                        </label>

                        <select
                          id="community-category"
                          value={communityForm.category}
                          onChange={(event) =>
                            setCommunityForm((previous) => ({
                              ...previous,
                              category: event.target.value,
                            }))
                          }
                        >
                          {categories.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="community-form-group community-form-full">
                        <label htmlFor="community-description">
                          Description *
                        </label>

                        <textarea
                          id="community-description"
                          value={communityForm.description}
                          onChange={(event) =>
                            setCommunityForm((previous) => ({
                              ...previous,
                              description: event.target.value,
                            }))
                          }
                          placeholder="What is this community about?"
                          maxLength="500"
                          rows="4"
                          required
                        />

                        <small>
                          {communityForm.description.length}/500 characters
                        </small>
                      </div>
                    </div>

                    <div className="community-form-actions">
                      <button
                        type="button"
                        className="ui-btn ui-btn-secondary"
                        onClick={closeCreateModal}
                        disabled={submitting}
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        className="ui-btn ui-btn-primary"
                        disabled={submitting}
                      >
                        {submitting ? 'Creating...' : 'Create Community'}
                      </button>
                    </div>
                  </form>
                </section>
              </div>
            )}

            {/* SEARCH AND FILTERS */}

            <section className="communities-toolbar">
              <div className="communities-search">
                <Icon name="search" size={16} />

                <input
                  type="text"
                  placeholder="Search communities..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />

                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear search"
                  >
                    <Icon name="close" size={15} />
                  </button>
                )}
              </div>

              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                aria-label="Filter by category"
              >
                <option value="All">All Categories</option>

                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                aria-label="Sort communities"
              >
                <option value="newest">Newest</option>
                <option value="popular">Most Popular</option>
                <option value="oldest">Oldest</option>
              </select>
            </section>

            {/* COMMUNITY LIST */}

            <section className="communities-list-section">
              <div className="communities-list-heading">
                <div>
                  <h2>Communities for you</h2>
                  <p>
                    {communities.length} communit
                    {communities.length === 1 ? 'y' : 'ies'} found
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="communities-empty">
                  <div className="community-loading-spinner" />
                  <p>Finding communities...</p>
                </div>
              ) : communities.length === 0 ? (
                <div className="communities-empty">
                  <div className="communities-empty-icon">
                    <Icon name="communities" size={24} />
                  </div>

                  <h3>No communities found</h3>
                  <p>Try another search or create a new community.</p>

                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    onClick={() => setShowCreateForm(true)}
                  >
                    Create Community
                  </button>
                </div>
              ) : (
                <div className="communities-grid">
                  {communities.map((community) => (
                    <article
                      className="community-card"
                      key={community._id}
                    >
                      <div className="community-card-top">
                        <div className="community-card-icon">
                          {getInitial(community.name)}
                        </div>

                        <span className="community-category">
                          {community.category}
                        </span>
                      </div>

                      <h3>{community.name}</h3>

                      <p className="community-card-description">
                        {community.description}
                      </p>

                      <div className="community-card-meta">
                        <span>
                          <Icon name="communities" size={14} />
                          {community.memberCount || 0} members
                        </span>

                        <span>
                          <Icon name="notes" size={14} />
                          {community.postCount || 0} posts
                        </span>
                      </div>

                      <div className="community-card-creator">
                        <div className="community-mini-avatar">
                          {getInitial(community.createdBy?.username)}
                        </div>

                        <span>
                          Created by{' '}
                          <strong>
                            {community.createdBy?.username || 'Student'}
                          </strong>
                        </span>
                      </div>

                      <div className="community-card-actions">
                        <button
                          type="button"
                          className="ui-btn ui-btn-secondary ui-btn-sm"
                          onClick={() =>
                            fetchCommunityDetails(community._id)
                          }
                        >
                          View Community
                        </button>

                        {isCreator(community) ? (
                          <span className="community-owner-badge">
                            Owner
                          </span>
                        ) : isMember(community) ? (
                          <button
                            type="button"
                            className="ui-btn ui-btn-secondary ui-btn-sm"
                            onClick={() => handleLeaveCommunity(community)}
                          >
                            Leave
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ui-btn ui-btn-primary ui-btn-sm"
                            onClick={() => handleJoinCommunity(community)}
                          >
                            Join
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* =====================================
            COMMUNITY DETAILS PAGE
        ===================================== */}

        {activeTab === 'details' && (
          <>
            {detailsLoading || !selectedCommunity ? (
              <div className="communities-empty">
                <div className="community-loading-spinner" />
                <p>Loading community...</p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="community-back-btn"
                  onClick={handleBackToDiscover}
                >
                  <Icon name="arrow-left" size={16} />
                  <span>Back to Communities</span>
                </button>

                {/* COMMUNITY HEADER */}

                <section className="community-details-header">
                  <div className="community-details-icon">
                    {getInitial(selectedCommunity.name)}
                  </div>

                  <div className="community-details-info">
                    <span className="community-category">
                      {selectedCommunity.category}
                    </span>

                    <h1>{selectedCommunity.name}</h1>

                    <p>{selectedCommunity.description}</p>

                    <div className="community-details-meta">
                      <span>
                        <Icon name="communities" size={14} />
                        {selectedCommunity.members?.length || 0} members
                      </span>

                      <span>
                        <Icon name="notes" size={14} />
                        {selectedCommunity.posts?.length || 0} posts
                      </span>

                      <span>
                        <Icon name="calendar" size={14} />
                        Created {formatDate(selectedCommunity.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="community-details-actions">
                    {isCreator(selectedCommunity) ? (
                      <span className="community-owner-badge">
                        <Icon name="check" size={14} />
                        <span>Community Owner</span>
                      </span>
                    ) : isMember(selectedCommunity) ? (
                      <button
                        type="button"
                        className="ui-btn ui-btn-secondary"
                        onClick={() =>
                          handleLeaveCommunity(selectedCommunity)
                        }
                      >
                        Leave Community
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ui-btn ui-btn-primary"
                        onClick={() =>
                          handleJoinCommunity(selectedCommunity)
                        }
                      >
                        Join Community
                      </button>
                    )}

                    {isCreator(selectedCommunity) && (
                      <button
                        type="button"
                        className="ui-btn ui-btn-danger"
                        onClick={handleDeleteCommunity}
                      >
                        Delete Community
                      </button>
                    )}
                  </div>
                </section>

                {/* COMMUNITY CONTENT */}

                <div className="community-details-layout">

                  {/* POSTS */}

                  <section className="community-posts-section">
                    <div className="community-posts-heading">
                      <div>
                        <h2>Community Feed</h2>
                        <p>
                          Share ideas and learn from other members.
                        </p>
                      </div>

                      {isAdmin(selectedCommunity) && (
                        <button
                          type="button"
                          className="ui-btn ui-btn-primary"
                          onClick={() => setShowPostForm(true)}
                        >
                          <Icon name="plus" size={16} />
                          <span>Create Post</span>
                        </button>
                      )}
                    </div>

                    {/* CREATE POST MODAL */}

                    {showPostForm && isAdmin(selectedCommunity) && (
                      <div
                        className="community-modal-overlay"
                        onMouseDown={(event) => {
                          if (event.target === event.currentTarget) {
                            closePostModal()
                          }
                        }}
                      >
                        <section
                          className="community-modal community-post-modal"
                          role="dialog"
                          aria-modal="true"
                          aria-labelledby="create-post-title"
                        >
                          <div className="community-modal-header">
                            <div>
                              <span className="mindora-eyebrow">
                                COMMUNITY DISCUSSION
                              </span>

                              <h2 id="create-post-title">
                                Create a Post
                              </h2>

                              <p>
                                Share an update with{' '}
                                {selectedCommunity.name}.
                              </p>
                            </div>

                            <button
                              type="button"
                              className="ui-icon-btn community-modal-close"
                              onClick={closePostModal}
                              aria-label="Close modal"
                              disabled={submitting}
                            >
                              <Icon name="close" size={19} />
                            </button>
                          </div>

                          <form onSubmit={handleCreatePost}>
                            <div className="community-post-modal-body">
                              <label htmlFor="community-post-content">
                                Your message
                              </label>

                              <textarea
                                id="community-post-content"
                                value={postContent}
                                onChange={(event) =>
                                  setPostContent(event.target.value)
                                }
                                placeholder="Share something useful with your community..."
                                maxLength="3000"
                                rows="7"
                                required
                                autoFocus
                              />

                              <div className="community-attachment-picker">
                                <label htmlFor="community-post-attachment">
                                  <Icon name="paperclip" size={14} />
                                  <span>
                                    Attach image or document
                                  </span>
                                </label>

                                <input
                                  id="community-post-attachment"
                                  type="file"
                                  accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.ppt,.pptx"
                                  onChange={(event) => {
                                    const file = event.target.files?.[0]

                                    if (!file) return

                                    if (file.size > 10 * 1024 * 1024) {
                                      setError(
                                        'File size must be 10 MB or less.',
                                      )
                                      event.target.value = ''
                                      return
                                    }

                                    setError('')
                                    setPostAttachment(file)
                                  }}
                                />

                                {postAttachment && (
                                  <div className="community-selected-file">
                                    <span>
                                      {postAttachment.name} ·{' '}
                                      {(
                                        postAttachment.size /
                                        (1024 * 1024)
                                      ).toFixed(2)}{' '}
                                      MB
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPostAttachment(null)

                                        const input =
                                          document.getElementById(
                                            'community-post-attachment',
                                          )

                                        if (input) input.value = ''
                                      }}
                                      aria-label="Remove selected attachment"
                                    >
                                      <Icon name="close" size={14} />
                                    </button>
                                  </div>
                                )}

                                <small>
                                  Images, PDF, DOC, DOCX, PPT and PPTX ·
                                  Maximum 10 MB
                                </small>
                              </div>
                            </div>

                            <div className="community-post-form-footer">
                              <span>
                                {postContent.length}/3000 characters
                              </span>

                              <div className="community-post-form-btns">
                                <button
                                  type="button"
                                  className="ui-btn ui-btn-secondary ui-btn-sm"
                                  onClick={closePostModal}
                                  disabled={submitting}
                                >
                                  Cancel
                                </button>

                                <button
                                  type="submit"
                                  className="ui-btn ui-btn-primary ui-btn-sm"
                                  disabled={
                                    submitting || !postContent.trim()
                                  }
                                >
                                  {submitting
                                    ? 'Publishing...'
                                    : 'Publish Post'}
                                </button>
                              </div>
                            </div>
                          </form>
                        </section>
                      </div>
                    )}

                    {/* POST LIST */}

                    {!selectedCommunity.posts?.length ? (
                      <div className="communities-empty">
                        <div className="communities-empty-icon">
                          <Icon name="notes" size={22} />
                        </div>

                        <h3>No posts yet</h3>

                        <p>
                          {isAdmin(selectedCommunity)
                            ? 'Create the first post for this community.'
                            : 'There are no posts in this community yet.'}
                        </p>
                      </div>
                    ) : (
                      <div className="community-posts-list">
                        {[...selectedCommunity.posts]
                          .reverse()
                          .map((post) => (
                            <article
                              className="community-post-card"
                              key={post._id}
                            >
                              <div className="community-post-header">
                                <div className="community-post-author">
                                  <div className="community-avatar">
                                    {post.author?.profilePicture ? (
                                      <img
                                        src={post.author.profilePicture}
                                        alt=""
                                      />
                                    ) : (
                                      getInitial(post.author?.username)
                                    )}
                                  </div>

                                  <div>
                                    <strong>
                                      {post.author?.username || 'Student'}
                                    </strong>

                                    <span>
                                      {formatDate(post.createdAt)}
                                    </span>
                                  </div>
                                </div>

                                {isAdmin(selectedCommunity) && (
                                  <button
                                    type="button"
                                    className="ui-icon-btn community-post-delete"
                                    onClick={() =>
                                      handleDeletePost(post._id)
                                    }
                                    title="Delete post"
                                    aria-label="Delete post"
                                  >
                                    <Icon name="trash" size={15} />
                                  </button>
                                )}
                              </div>

                              {post.content && (
                                <p className="community-post-content">
                                  {post.content}
                                </p>
                              )}

                              {post.attachment && (
                                <div className="community-post-attachment">
                                  {attachmentUrls[post._id] ? (
                                    post.attachment.mimeType?.startsWith(
                                      'image/',
                                    ) ? (
                                      <a
                                        href={attachmentUrls[post._id]}
                                        target="_blank"
                                        rel="noreferrer"
                                      >
                                        <img
                                          className="community-post-image"
                                          src={attachmentUrls[post._id]}
                                          alt={
                                            post.attachment.originalName ||
                                            'Community attachment'
                                          }
                                        />
                                      </a>
                                    ) : (
                                      <a
                                        className="community-post-file"
                                        href={attachmentUrls[post._id]}
                                        target="_blank"
                                        rel="noreferrer"
                                        {...(!post.attachment.mimeType?.includes(
                                          'pdf',
                                        )
                                          ? {
                                              download:
                                                post.attachment.originalName ||
                                                true,
                                            }
                                          : {})}
                                      >
                                        <span className="community-file-icon">
                                          {post.attachment.mimeType?.includes(
                                            'pdf',
                                          )
                                            ? 'PDF'
                                            : 'DOC'}
                                        </span>

                                        <span className="community-file-info">
                                          <strong>
                                            {post.attachment.originalName ||
                                              'Attached file'}
                                          </strong>

                                          <small>
                                            {(
                                              post.attachment.size /
                                              (1024 * 1024)
                                            ).toFixed(2)}{' '}
                                            MB
                                          </small>
                                        </span>

                                        <span className="community-file-download">
                                          {post.attachment.mimeType?.includes(
                                            'pdf',
                                          )
                                            ? 'Open'
                                            : 'Download'}
                                        </span>
                                      </a>
                                    )
                                  ) : (
                                    <div className="community-file-loading">
                                      Loading attachment...
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="community-post-actions">
                                <button
                                  type="button"
                                  className={
                                    isPostLiked(post)
                                      ? 'community-like-btn liked'
                                      : 'community-like-btn'
                                  }
                                  onClick={() =>
                                    handleLikePost(post._id)
                                  }
                                  disabled={!isMember(selectedCommunity)}
                                  title={
                                    isMember(selectedCommunity)
                                      ? 'Like or unlike this post'
                                      : 'Join the community to like posts'
                                  }
                                >
                                  <Icon
                                    name={
                                      isPostLiked(post)
                                        ? 'heart-filled'
                                        : 'heart'
                                    }
                                    size={15}
                                  />

                                  <span>
                                    {post.likes?.length || 0} Likes
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  className="community-comments-toggle"
                                  onClick={() =>
                                    toggleComments(post._id)
                                  }
                                  aria-expanded={Boolean(
                                    expandedComments[post._id],
                                  )}
                                >
                                  <Icon name="chats" size={14} />

                                  <span>
                                    Comments ({post.comments?.length || 0})
                                  </span>

                                  <Icon
                                    name="chevron-down"
                                    size={14}
                                    className={
                                      expandedComments[post._id]
                                        ? 'rotated'
                                        : ''
                                    }
                                  />
                                </button>
                              </div>

                              {/* COMMENTS */}

                              {expandedComments[post._id] && (
                                <div className="community-comments">
                                  {post.comments?.length > 0 ? (
                                    post.comments.map((comment) => (
                                      <div
                                        className="community-comment"
                                        key={comment._id}
                                      >
                                        <div className="community-comment-avatar">
                                          {getInitial(
                                            comment.author?.username,
                                          )}
                                        </div>

                                        <div className="community-comment-content">
                                          <div className="community-comment-meta">
                                            <strong>
                                              {comment.author?.username ||
                                                'Student'}
                                            </strong>

                                            <span>
                                              {formatDate(comment.createdAt)}
                                            </span>
                                          </div>

                                          <p>{comment.content}</p>
                                        </div>
                                      </div>
                                    ))
                                  ) : (
                                    <p className="community-no-comments">
                                      No comments yet. Start the conversation!
                                    </p>
                                  )}

                                  {isMember(selectedCommunity) && (
                                    <form
                                      className="community-comment-form"
                                      onSubmit={(event) =>
                                        handleAddComment(event, post._id)
                                      }
                                    >
                                      <input
                                        type="text"
                                        placeholder="Write a comment..."
                                        value={
                                          commentInputs[post._id] || ''
                                        }
                                        onChange={(event) =>
                                          setCommentInputs((previous) => ({
                                            ...previous,
                                            [post._id]: event.target.value,
                                          }))
                                        }
                                        maxLength="1000"
                                      />

                                      <button
                                        type="submit"
                                        className="ui-btn ui-btn-primary ui-btn-sm"
                                        disabled={
                                          !commentInputs[post._id]?.trim()
                                        }
                                      >
                                        Send
                                      </button>
                                    </form>
                                  )}
                                </div>
                              )}
                            </article>
                          ))}
                      </div>
                    )}
                  </section>

                  {/* MEMBERS SIDEBAR */}

                  <aside className="community-members-panel">
                    <div className="community-members-heading">
                      <h2>Members</h2>

                      <span>
                        {selectedCommunity.members?.length || 0}
                      </span>
                    </div>

                    <div className="community-members-list">
                      {selectedCommunity.members?.map((member) => {
                        const memberId = member?._id || member

                        const creatorId =
                          selectedCommunity.createdBy?._id ||
                          selectedCommunity.createdBy

                        const memberIsCreator =
                          String(memberId) === String(creatorId)

                        const memberIsAdmin =
                          selectedCommunity.admins?.some((admin) => {
                            const adminId = admin?._id || admin
                            return String(adminId) === String(memberId)
                          })

                        return (
                          <div
                            className="community-member-item"
                            key={memberId}
                          >
                            <div className="community-member-avatar">
                              {member?.profilePicture ? (
                                <img
                                  src={member.profilePicture}
                                  alt=""
                                />
                              ) : (
                                getInitial(member?.username)
                              )}
                            </div>

                            <div className="community-member-info">
                              <strong>
                                {member?.username || 'Student'}
                              </strong>

                              <span>
                                {memberIsCreator
                                  ? 'Creator'
                                  : memberIsAdmin
                                    ? 'Admin'
                                    : 'Member'}
                              </span>
                            </div>

                            {isAdmin(selectedCommunity) &&
                              !memberIsCreator &&
                              (!memberIsAdmin ||
                                isCreator(selectedCommunity)) && (
                                <button
                                  type="button"
                                  className="ui-icon-btn community-remove-member"
                                  title="Remove member"
                                  aria-label="Remove member"
                                  onClick={() =>
                                    handleRemoveMember(member)
                                  }
                                >
                                  <Icon name="close" size={14} />
                                </button>
                              )}
                          </div>
                        )
                      })}
                    </div>
                  </aside>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </AppShell>
  )
}

export default Communities