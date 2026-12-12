import Icon from '../ui/Icons'
import './RecentResources.css'
import API_BASE_URL from '../../config/api'

const RESOURCES_API = `${API_BASE_URL}/resources`

function RecentResources({
  resources = [],
  loading = false,
  onViewAll,
  onResourceViewed,
}) {
  const getToken = () => sessionStorage.getItem('mindoraToken')

  // ==========================================
  // FILE TYPE DETAILS
  // ==========================================

  const getFileMeta = (fileName = '', type = '') => {
    const ext = (
      fileName.split('.').pop() || type || ''
    ).toLowerCase()

    if (ext.includes('pdf')) {
      return { label: 'PDF', tone: 'pdf', icon: 'file' }
    }

    if (ext.includes('ppt')) {
      return { label: 'PPT', tone: 'ppt', icon: 'layers' }
    }

    if (ext.includes('doc')) {
      return { label: 'DOC', tone: 'doc', icon: 'notes' }
    }

    if (
      ['png', 'jpg', 'jpeg', 'webp'].some((extension) =>
        ext.includes(extension),
      ) ||
      type.toLowerCase().includes('image')
    ) {
      return { label: 'IMG', tone: 'img', icon: 'image' }
    }

    return {
      label: ext ? ext.toUpperCase().slice(0, 4) : 'FILE',
      tone: 'file',
      icon: 'file',
    }
  }

  // ==========================================
  // UPLOADER NAME
  // ==========================================

  const getUploaderName = (resource) => {
    if (resource.uploader?.username) {
      return resource.uploader.username
    }

    return 'Community member'
  }

  // ==========================================
  // PREVIEW RESOURCE
  // ==========================================

  const handlePreview = async (resource) => {
    const extension =
      resource.originalFileName
        ?.split('.')
        .pop()
        ?.toLowerCase() || ''

    const previewableExtensions = [
      'pdf',
      'jpg',
      'jpeg',
      'png',
      'webp',
    ]

    if (!previewableExtensions.includes(extension)) {
      alert(
        'Preview is not supported for this file type. Please download it from the Resources page.',
      )
      return
    }

    const token = getToken()

    if (!token) {
      alert('Please login again to preview this resource.')
      return
    }

    const previewTab = window.open('', '_blank')

    if (!previewTab) {
      alert('Please allow pop-ups to preview this resource.')
      return
    }

    try {
      previewTab.document.write(`
        <html>
          <head>
            <title>Loading Preview...</title>
          </head>
          <body style="font-family: Arial; padding: 30px;">
            Loading resource preview...
          </body>
        </html>
      `)

      const response = await fetch(
        `${RESOURCES_API}/${resource._id}/preview`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))

        throw new Error(
          data.message || 'Unable to preview resource.',
        )
      }

      const blob = await response.blob()

      const previewUrl = window.URL.createObjectURL(blob)

      previewTab.location.href = previewUrl

      // Update the dashboard's recently viewed list.
      onResourceViewed?.(resource._id)

    } catch (error) {
      previewTab.close()

      alert(error.message || 'Unable to preview resource.')
    }
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="recent-resources">
      <div className="resources-header">
        <div>
          <h2>Recent Resources</h2>
          <p>Resources you've recently viewed.</p>
        </div>

        <button
          type="button"
          className="resources-view-all"
          onClick={onViewAll}
        >
          <span>View all</span>
          <Icon name="arrow-right" size={14} />
        </button>
      </div>

      {loading ? (
        <div className="resources-empty">
          <div className="resources-empty-icon">
            <Icon name="clock" size={20} />
          </div>

          <p>Loading recent resources...</p>
        </div>
      ) : resources.length === 0 ? (
        <div className="resources-empty">
          <div className="resources-empty-icon">
            <Icon name="resources" size={20} />
          </div>

          <h3>No recently viewed resources</h3>

          <p>
            Resources you preview will appear here.
          </p>
        </div>
      ) : (
        <div className="resources-list">
          {resources.map((resource) => {
            const meta = getFileMeta(
              resource.originalFileName,
              resource.fileType,
            )

            return (
              <button
                type="button"
                className="resource-item"
                key={resource._id}
                onClick={() => handlePreview(resource)}
                title="Click to preview resource"
              >
                <div
                  className={`resource-icon resource-icon--${meta.tone}`}
                >
                  <Icon name={meta.icon} size={18} />
                </div>

                <div className="resource-details">
                  <h3>{resource.title}</h3>

                  <p>
                    {resource.subject || 'General'} ·{' '}
                    {getUploaderName(resource)}
                  </p>
                </div>

                <div className="resource-badges">
                  <span className="resource-format">
                    {meta.label}
                  </span>

                  <span className="resource-category">
                    {resource.category || 'Other'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default RecentResources