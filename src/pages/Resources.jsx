import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import API_BASE_URL from '../config/api'
import './Resources.css'

const RESOURCES_API = `${API_BASE_URL}/resources`
const LEADERBOARD_API = `${API_BASE_URL}/leaderboard`

const categories = [
'Notes',
'Assignments',
'Presentations',
'Question Papers',
'Books',
'Other',
]

const levels = [
{ level: 1, name: 'Beginner', xp: 0 },
{ level: 2, name: 'Learner', xp: 100 },
{ level: 3, name: 'Contributor', xp: 300 },
{ level: 4, name: 'Knowledge Sharer', xp: 600 },
{ level: 5, name: 'Scholar', xp: 1000 },
{ level: 6, name: 'Master Scholar', xp: 2000 },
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

const formatFileSize = (bytes) => {
if (!bytes) return '0 KB'

if (bytes < 1024 * 1024) {
return `${(bytes / 1024).toFixed(1)} KB`
}

return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const getFileMeta = (fileName = '') => {
const extension = fileName.split('.').pop().toLowerCase()

if (extension === 'pdf') {
return { icon: 'file', tone: 'pdf', ext: 'PDF' }
}

if (['doc', 'docx'].includes(extension)) {
return { icon: 'notes', tone: 'doc', ext: extension.toUpperCase() }
}

if (['ppt', 'pptx'].includes(extension)) {
return { icon: 'layers', tone: 'ppt', ext: extension.toUpperCase() }
}

if (['jpg', 'jpeg', 'png', 'webp'].includes(extension)) {
return { icon: 'image', tone: 'img', ext: extension.toUpperCase() }
}

return {
icon: 'file',
tone: 'default',
ext: extension ? extension.toUpperCase().slice(0, 4) : 'FILE',
}
}

const initialFormData = {
title: '',
description: '',
subject: '',
category: 'Notes',
file: null,
}

function Resources({ user: authenticatedUser, onLogout }) {
const [user] = useState(() => {
if (authenticatedUser) return authenticatedUser

try {
const storedUser = sessionStorage.getItem('mindoraUser')
return storedUser ? JSON.parse(storedUser) : null
} catch {
return null
}
})

const [resources, setResources] = useState([])
const [leaderboard, setLeaderboard] = useState([])
const [currentUserStats, setCurrentUserStats] = useState(null)

const [loading, setLoading] = useState(true)
const [uploading, setUploading] = useState(false)
const [downloadingId, setDownloadingId] = useState(null)

const [error, setError] = useState('')
const [success, setSuccess] = useState('')

const [showUploadForm, setShowUploadForm] = useState(false)

const [searchTerm, setSearchTerm] = useState('')
const [selectedCategory, setSelectedCategory] = useState('All')
const [selectedSubject, setSelectedSubject] = useState('All')

const [formData, setFormData] = useState(initialFormData)

const fileInputRef = useRef(null)

// API REQUEST
const apiRequest = useCallback(async (url, options = {}) => {
const response = await fetch(url, {
...options,
headers: {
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

// FETCH RESOURCES
const fetchResources = useCallback(async () => {
const data = await apiRequest(RESOURCES_API)
setResources(Array.isArray(data) ? data : data.resources || [])
}, [apiRequest])

// FETCH LEADERBOARD
const fetchLeaderboard = useCallback(async () => {
const data = await apiRequest(LEADERBOARD_API)

setLeaderboard(data.leaderboard || [])
setCurrentUserStats(data.currentUser || null)
}, [apiRequest])

// LOAD PAGE DATA
const loadPageData = useCallback(async () => {
try {
await Promise.all([
fetchResources(),
fetchLeaderboard(),
])
} catch (err) {
setError(err.message || 'Unable to load resources.')
} finally {
setLoading(false)
}
}, [fetchResources, fetchLeaderboard])

// INITIAL DATA LOAD
useEffect(() => {
const timer = setTimeout(() => {
loadPageData()
}, 0)

return () => clearTimeout(timer)
}, [loadPageData])

// OPEN UPLOAD MODAL
const openUploadModal = () => {
setError('')
setSuccess('')
setShowUploadForm(true)
}

// CLOSE UPLOAD MODAL
const closeUploadModal = useCallback(() => {
if (uploading) return

setShowUploadForm(false)
setFormData(initialFormData)
setError('')

if (fileInputRef.current) {
fileInputRef.current.value = ''
}
}, [uploading])

// CLOSE MODAL WITH ESCAPE KEY
useEffect(() => {
if (!showUploadForm) return

const handleEscape = (event) => {
if (event.key === 'Escape') {
closeUploadModal()
}
}

document.addEventListener('keydown', handleEscape)

return () => {
document.removeEventListener('keydown', handleEscape)
}
}, [showUploadForm, closeUploadModal])

// INPUT CHANGE
const handleInputChange = (event) => {
const { name, value } = event.target

setFormData((previous) => ({
...previous,
[name]: value,
}))
}

// FILE CHANGE
const handleFileChange = (event) => {
const file = event.target.files?.[0] || null

setFormData((previous) => ({
...previous,
file,
}))

setError('')
}

// UPLOAD RESOURCE
const handleUpload = async (event) => {
event.preventDefault()

setError('')
setSuccess('')

if (!formData.file) {
setError('Please select a file to upload.')
return
}

if (formData.file.size > 10 * 1024 * 1024) {
setError('File size must be 10 MB or less.')
return
}

const uploadData = new FormData()

uploadData.append('title', formData.title)
uploadData.append('description', formData.description)
uploadData.append('subject', formData.subject)
uploadData.append('category', formData.category)
uploadData.append('file', formData.file)

setUploading(true)

try {
const data = await apiRequest(RESOURCES_API, {
method: 'POST',
body: uploadData,
})

setSuccess(
`Resource uploaded successfully! You earned ${data.xpEarned || 0} XP.`,
)

setFormData(initialFormData)

if (fileInputRef.current) {
fileInputRef.current.value = ''
}

setShowUploadForm(false)

await Promise.all([
fetchResources(),
fetchLeaderboard(),
])
} catch (err) {
setError(err.message || 'Unable to upload resource.')
} finally {
setUploading(false)
}
}


// PREVIEW RESOURCE
const handlePreview = async (resource) => {
setError('')
setSuccess('')

const extension = resource.originalFileName
?.split('.')
.pop()
?.toLowerCase()

// All supported preview formats.
const previewableExtensions = [
'pdf',
'doc',
'docx',
'ppt',
'pptx',
'jpg',
'jpeg',
'png',
'webp',
]

if (!previewableExtensions.includes(extension)) {
setError('Preview is not supported for this file type.')
return
}

// Open a new tab immediately to avoid popup blocking.
const previewTab = window.open('', '_blank')

if (!previewTab) {
setError('Please allow pop-ups to preview this resource.')
return
}

previewTab.document.title = 'Loading Resource Preview'
previewTab.document.body.innerHTML = `
<div style="
font-family: Arial, sans-serif;
display: flex;
align-items: center;
justify-content: center;
height: 90vh;
color: #555;
">
Loading resource preview...
</div>
`

try {
const response = await fetch(
`${RESOURCES_API}/${resource._id}/preview`,
{
headers: {
Authorization: `Bearer ${getToken()}`,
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

// Ensure the backend returned a valid preview response.
if (!blob.size) {
throw new Error('The preview file is empty.')
}

const previewUrl = window.URL.createObjectURL(blob)

previewTab.location.replace(previewUrl)

// Release the object URL when the preview tab closes.
const cleanupInterval = setInterval(() => {
if (previewTab.closed) {
window.URL.revokeObjectURL(previewUrl)
clearInterval(cleanupInterval)
}
}, 1000)

} catch (err) {
previewTab.close()

setError(
err.message || 'Unable to preview resource.',
)
}
}

// DOWNLOAD RESOURCE
const handleDownload = async (resource) => {
setError('')
setSuccess('')
setDownloadingId(resource._id)

try {
const response = await fetch(
`${RESOURCES_API}/${resource._id}/download`,
{
headers: {
Authorization: `Bearer ${getToken()}`,
},
},
)

if (!response.ok) {
const data = await response.json().catch(() => ({}))
throw new Error(data.message || 'Download failed.')
}

const blob = await response.blob()
const downloadUrl = window.URL.createObjectURL(blob)

const link = document.createElement('a')
link.href = downloadUrl
link.download = resource.originalFileName || resource.fileName

document.body.appendChild(link)
link.click()
link.remove()

window.URL.revokeObjectURL(downloadUrl)

setSuccess('Download started successfully.')

await Promise.all([
fetchResources(),
fetchLeaderboard(),
])
} catch (err) {
setError(err.message || 'Unable to download resource.')
} finally {
setDownloadingId(null)
}
}

// DELETE RESOURCE
const handleDelete = async (resource) => {
const confirmed = window.confirm(
`Are you sure you want to delete "${resource.title}"?`,
)

if (!confirmed) return

setError('')
setSuccess('')

try {
await apiRequest(`${RESOURCES_API}/${resource._id}`, {
method: 'DELETE',
})

setSuccess('Resource deleted successfully.')

await Promise.all([
fetchResources(),
fetchLeaderboard(),
])
} catch (err) {
setError(err.message || 'Unable to delete resource.')
}
}

// NAVIGATION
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

// LOGOUT
const handleLogout = () => {
if (onLogout) {
onLogout()
} else {
sessionStorage.removeItem('mindoraToken')
sessionStorage.removeItem('mindoraUser')
window.location.href = '/'
}
}

// SUBJECT FILTERS
const subjects = useMemo(() => {
return [
'All',
...new Set(
resources.map((item) => item.subject).filter(Boolean),
),
]
}, [resources])

// FILTER RESOURCES
const filteredResources = useMemo(() => {
return resources.filter((resource) => {
const search = searchTerm.toLowerCase()

const matchesSearch =
resource.title?.toLowerCase().includes(search) ||
resource.description?.toLowerCase().includes(search) ||
resource.subject?.toLowerCase().includes(search) ||
resource.uploader?.username?.toLowerCase().includes(search)

const matchesCategory =
selectedCategory === 'All' ||
resource.category === selectedCategory

const matchesSubject =
selectedSubject === 'All' ||
resource.subject === selectedSubject

return matchesSearch && matchesCategory && matchesSubject
})
}, [resources, searchTerm, selectedCategory, selectedSubject])

// CHECK RESOURCE OWNER
const isMyResource = (resource) => {
const uploaderId = resource.uploader?._id || resource.uploader
const currentId = user?._id || user?.id || currentUserStats?.id

return String(uploaderId) === String(currentId)
}

// XP LEVEL CALCULATION
const totalXP = currentUserStats?.totalXP || 0

const currentLevel =
levels.findLast((item) => totalXP >= item.xp) || levels[0]

const nextLevel = levels.find((item) => item.xp > totalXP)

const progress = nextLevel
? Math.min(
100,
((totalXP - currentLevel.xp) /
(nextLevel.xp - currentLevel.xp)) *
100,
)
: 100

return (
<AppShell
activePage="resources"
user={user}
onNavigate={handleNavigate}
onLogout={handleLogout}
>
<main className="mindora-shell-content resources-content">

{/* PAGE HEADING */}
<div className="mindora-page-header resources-heading">
<div>
<span className="mindora-eyebrow">
LEARN · SHARE · GROW
</span>

<h1>Resource Hub</h1>

<p>
Discover curated study materials and share knowledge with your
learning community.
</p>
</div>

<button
type="button"
className="ui-btn ui-btn-primary"
onClick={openUploadModal}
>
<Icon name="upload" size={16} />
<span>Upload Resource</span>
</button>
</div>

{/* ALERTS */}
{error && !showUploadForm && (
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

{/* XP OVERVIEW */}
<section className="resources-xp-card">
<div className="resources-xp-info">
<div className="resources-xp-icon">
<Icon name="award" size={24} />
</div>

<div>
<span className="resources-card-label">
YOUR LEARNING JOURNEY
</span>

<h2>
{currentLevel.name}

<span className="resources-level-pill">
Level {currentLevel.level}
</span>
</h2>

<p>
Keep contributing helpful notes to earn XP and level up.
</p>
</div>
</div>

<div className="resources-xp-progress">
<div className="resources-xp-numbers">
<strong>{totalXP} XP</strong>

<span>
{nextLevel
? `${nextLevel.xp - totalXP} XP to ${nextLevel.name}`
: 'Maximum level reached'}
</span>
</div>

<div className="resources-progress-track">
<div
className="resources-progress-fill"
style={{ width: `${progress}%` }}
/>
</div>

<div className="resources-progress-labels">
<span>{currentLevel.name}</span>
<span>{nextLevel?.name || 'Master Scholar'}</span>
</div>
</div>
</section>

{/* XP REWARDS */}
<section className="resources-rewards">
<div className="resources-reward-item">
<span className="resources-reward-icon tone-sea">
<Icon name="upload" size={18} />
</span>

<div>
<strong>+20 XP</strong>
<p>Successful resource upload</p>
</div>
</div>

<div className="resources-reward-item">
<span className="resources-reward-icon tone-accent">
<Icon name="notes" size={18} />
</span>

<div>
<strong>+5 XP</strong>
<p>Detailed description (100+ chars)</p>
</div>
</div>

<div className="resources-reward-item">
<span className="resources-reward-icon tone-success">
<Icon name="trophy" size={18} />
</span>

<div>
<strong>+10 XP</strong>
<p>First 5 community downloads</p>
</div>
</div>
</section>

{/* UPLOAD RESOURCE MODAL */}
{showUploadForm && (
<div
className="resources-modal-overlay"
onMouseDown={(event) => {
if (
event.target === event.currentTarget &&
!uploading
) {
closeUploadModal()
}
}}
>
<section
className="resources-upload-modal"
role="dialog"
aria-modal="true"
aria-labelledby="resources-modal-title"
>
{/* MODAL HEADER */}
<div className="resources-modal-header">
<div className="resources-modal-heading">
<div className="resources-modal-icon">
<Icon name="upload" size={21} />
</div>

<div>
<span className="resources-card-label">
RESOURCE LIBRARY
</span>

<h2 id="resources-modal-title">
Upload Resource
</h2>

<p>
Share useful study material with your community.
</p>
</div>
</div>

<button
type="button"
className="ui-icon-btn resources-modal-close"
onClick={closeUploadModal}
disabled={uploading}
aria-label="Close upload window"
>
<Icon name="close" size={19} />
</button>
</div>

{/* MODAL BODY */}
<form onSubmit={handleUpload}>
<div className="resources-modal-body">

{error && (
<div className="ui-alert ui-alert--error">
<span>{error}</span>

<button
type="button"
className="ui-alert-close"
onClick={() => setError('')}
aria-label="Dismiss error"
>
<Icon name="close" size={15} />
</button>
</div>
)}

<div className="resources-form-grid">

{/* TITLE */}
<div className="resources-form-group">
<label htmlFor="resource-title">
Resource Title <span>*</span>
</label>

<input
id="resource-title"
type="text"
name="title"
value={formData.title}
onChange={handleInputChange}
placeholder="e.g. Java Programming Notes"
maxLength="100"
required
/>
</div>

{/* SUBJECT */}
<div className="resources-form-group">
<label htmlFor="resource-subject">
Subject <span>*</span>
</label>

<input
id="resource-subject"
type="text"
name="subject"
value={formData.subject}
onChange={handleInputChange}
placeholder="e.g. Java Programming"
required
/>
</div>

{/* CATEGORY */}
<div className="resources-form-group resources-full-width">
<label htmlFor="resource-category">
Category <span>*</span>
</label>

<select
id="resource-category"
name="category"
value={formData.category}
onChange={handleInputChange}
required
>
{categories.map((category) => (
<option key={category} value={category}>
{category}
</option>
))}
</select>
</div>

{/* FILE UPLOAD */}
<div className="resources-form-group resources-full-width">
<label>
Upload File <span>*</span>
</label>

<label
htmlFor="resource-file"
className={`resources-file-dropzone ${
formData.file ? 'has-file' : ''
}`}
>
<input
ref={fileInputRef}
id="resource-file"
type="file"
accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
onChange={handleFileChange}
required
disabled={uploading}
/>

<span className="resources-file-upload-icon">
<Icon
name={formData.file ? 'file' : 'upload'}
size={23}
/>
</span>

<span className="resources-file-upload-text">
<strong>
{formData.file
? formData.file.name
: 'Click to choose a file'}
</strong>

<small>
{formData.file
? `${formatFileSize(formData.file.size)} · File selected`
: 'or drag and drop your file here'}
</small>
</span>

<span className="resources-file-browse">
Browse
</span>
</label>

<small>
PDF, DOC, DOCX, PPT, PPTX or images · Maximum 10 MB
</small>
</div>

{/* DESCRIPTION */}
<div className="resources-form-group resources-full-width">
<label htmlFor="resource-description">
Description
</label>

<textarea
id="resource-description"
name="description"
value={formData.description}
onChange={handleInputChange}
placeholder="Describe what this resource contains and how it can help other students..."
maxLength="500"
rows="4"
/>

<small>
{formData.description.length}/500 characters.
Descriptions of 100+ characters earn an additional 5 XP.
</small>
</div>

</div>
</div>

{/* MODAL FOOTER */}
<div className="resources-modal-footer">
<button
type="button"
className="ui-btn ui-btn-secondary"
onClick={closeUploadModal}
disabled={uploading}
>
Cancel
</button>

<button
type="submit"
className="ui-btn ui-btn-primary"
disabled={uploading}
>
<Icon name="upload" size={16} />

<span>
{uploading ? 'Uploading...' : 'Publish Resource'}
</span>
</button>
</div>
</form>
</section>
</div>
)}

{/* RESOURCE LIBRARY AND LEADERBOARD */}
<div className="resources-main-grid">

{/* RESOURCE LIBRARY */}
<section className="resources-library">
<div className="resources-section-heading">
<div>
<h2>Explore Resources</h2>

<p>
{filteredResources.length} resource
{filteredResources.length !== 1 ? 's' : ''} available
</p>
</div>
</div>

{/* SEARCH AND FILTERS */}
<div className="resources-toolbar">
<div className="resources-search">
<Icon name="search" size={16} />

<input
type="text"
placeholder="Search resources, subjects, or contributors..."
value={searchTerm}
onChange={(event) => setSearchTerm(event.target.value)}
/>
</div>

<div className="resources-filters">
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
value={selectedSubject}
onChange={(event) => setSelectedSubject(event.target.value)}
aria-label="Filter by subject"
>
{subjects.map((subject) => (
<option key={subject} value={subject}>
{subject === 'All' ? 'All Subjects' : subject}
</option>
))}
</select>
</div>
</div>

{/* RESOURCE LIST */}
<div className="resources-list">
{loading ? (
<div className="resources-empty">
Loading resources...
</div>
) : filteredResources.length === 0 ? (
<div className="resources-empty">
<div className="resources-empty-icon">
<Icon name="resources" size={22} />
</div>

<h3>No resources found</h3>

<p>
Try changing your search or upload a new resource.
</p>
</div>
) : (
filteredResources.map((resource) => {
const fileMeta = getFileMeta(resource.originalFileName)

return (
<article
className="resource-card"
key={resource._id}
>
<div
className={`resource-file-icon tone-${fileMeta.tone}`}
>
<Icon name={fileMeta.icon} size={20} />
</div>

<div className="resource-card-content">
<div className="resource-card-top">
<div className="resource-card-tags">
<span className="resource-category">
{resource.category}
</span>

<span className="resource-ext-badge">
{fileMeta.ext}
</span>
</div>

<span className="resource-date">
{formatDate(resource.createdAt)}
</span>
</div>

<h3>{resource.title}</h3>

<p className="resource-description">
{resource.description || 'No description provided.'}
</p>

<div className="resource-meta">
<span>
<Icon name="folder" size={13} />
{resource.subject}
</span>

<span>
<Icon name="user" size={13} />
{resource.uploader?.username || 'Student'}
</span>
</div>

<div className="resource-card-footer">
<div className="resource-file-details">
<span>
{formatFileSize(resource.fileSize)}
</span>

<span>·</span>

<span>
{resource.downloads || 0} downloads
</span>
</div>

<div className="resource-actions">
<button
type="button"
className="ui-btn ui-btn-secondary ui-btn-sm"
onClick={() => handlePreview(resource)}
>
<Icon name="arrow-up-right" size={14} />
<span>Preview</span>
</button>

<button
type="button"
className="ui-btn ui-btn-primary ui-btn-sm"
onClick={() => handleDownload(resource)}
disabled={downloadingId === resource._id}
>
<Icon name="download" size={14} />

<span>
{downloadingId === resource._id
? 'Downloading...'
: 'Download'}
</span>
</button>

{isMyResource(resource) && (
<button
type="button"
className="ui-btn ui-btn-danger ui-btn-sm"
onClick={() => handleDelete(resource)}
aria-label="Delete resource"
>
<Icon name="trash" size={14} />
</button>
)}
</div>
</div>
</div>
</article>
)
})
)}
</div>
</section>

{/* LEADERBOARD */}
<aside className="resources-leaderboard">
<div className="resources-section-heading">
<div>
<h2>Leaderboard</h2>
<p>Top knowledge contributors</p>
</div>

<span className="leaderboard-trophy">
<Icon name="trophy" size={18} />
</span>
</div>

{loading ? (
<div className="resources-empty">
Loading leaderboard...
</div>
) : leaderboard.length === 0 ? (
<div className="resources-empty">
No contributors yet.
</div>
) : (
<div className="leaderboard-list">
{leaderboard.map((student) => {
const isCurrent =
String(student.id) === String(currentUserStats?.id)

const rankClass =
student.rank <= 3
? `rank-${student.rank}`
: ''

return (
<div
className={`leaderboard-item ${
isCurrent ? 'leaderboard-current-user' : ''
}`}
key={student.id}
>
<span className={`leaderboard-rank ${rankClass}`}>
{student.rank}
</span>

<div className="leaderboard-avatar">
{student.profilePicture ? (
<img
src={student.profilePicture}
alt=""
/>
) : (
student.username?.charAt(0).toUpperCase() || 'S'
)}
</div>

<div className="leaderboard-student">
<strong>{student.username}</strong>
<span>Level {student.level}</span>
</div>

<strong className="leaderboard-xp">
{student.totalXP} XP
</strong>
</div>
)
})}
</div>
)}

{currentUserStats && (
<div className="leaderboard-your-rank">
<span>Your Rank</span>

<div className="leaderboard-your-rank-row">
<strong>#{currentUserStats.rank}</strong>

<div>
<p>{currentUserStats.username}</p>
<small>{currentUserStats.totalXP} XP</small>
</div>
</div>
</div>
)}
</aside>

</div>
</main>
</AppShell>
)
}

export default Resources
