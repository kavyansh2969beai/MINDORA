import { useCallback, useEffect, useRef, useState } from 'react'

import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import API_BASE_URL from '../config/api'
import './Notes.css'

const NOTES_API = `${API_BASE_URL}/notes`

const FOLDERS = [
  'All',
  'General',
  'Lecture Notes',
  'Exam Prep',
  'Lab & Code',
  'Quick Notes',
]

const PAPER_STYLES = [
  { id: 'lined', label: 'Lined' },
  { id: 'grid', label: 'Grid' },
  { id: 'dotted', label: 'Dotted' },
  { id: 'plain', label: 'Plain' },
]

const PAGE_COLORS = [
  '#ffffff',
  '#fffdf5',
  '#f0fdf4',
  '#eff6ff',
  '#fdf2f8',
  '#f5f3ff',
]

const FONT_OPTIONS = [
  'Inter',
  'Arial',
  'Georgia',
  'Verdana',
  'Courier New',
]

const getToken = () => sessionStorage.getItem('mindoraToken')

const sanitizeHTML = (html) => {
  const parser = new DOMParser()
  const parsedDocument = parser.parseFromString(html || '', 'text/html')

  const allowedTags = [
    'P',
    'DIV',
    'BR',
    'B',
    'STRONG',
    'SPAN',
    'I',
    'EM',
    'U',
    'S',
    'UL',
    'OL',
    'LI',
    'H1',
    'H2',
    'H3',
    'BLOCKQUOTE',
    'PRE',
    'CODE',
  ]

  const cleanNode = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove()
        return
      }

      if (child.nodeType !== Node.ELEMENT_NODE) {
        return
      }

      cleanNode(child)

      if (!allowedTags.includes(child.tagName)) {
        child.replaceWith(...Array.from(child.childNodes))
        return
      }

      const alignment = child.style.textAlign
      const fontStyle = child.style.fontStyle
      const textDecoration = child.style.textDecoration

      Array.from(child.attributes).forEach((attribute) => {
        child.removeAttribute(attribute.name)
      })

      if (['left', 'center', 'right', 'justify'].includes(alignment)) {
        child.style.textAlign = alignment
      }

      if (fontStyle === 'italic' || fontStyle === 'normal') {
        child.style.fontStyle = fontStyle
      }

      if (['underline', 'line-through', 'none'].includes(textDecoration)) {
        child.style.textDecoration = textDecoration
      }
    })
  }

  cleanNode(parsedDocument.body)

  return parsedDocument.body.innerHTML
}

const htmlToText = (html) => {
  const parser = new DOMParser()
  const parsedDocument = parser.parseFromString(html || '', 'text/html')

  return parsedDocument.body.textContent || ''
}

const escapeHTML = (value = '') => {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }

    return entities[character]
  })
}

function Notes({ user: authenticatedUser, onLogout }) {
  const [user] = useState(() => {
    if (authenticatedUser) {
      return authenticatedUser
    }

    try {
      const storedUser = sessionStorage.getItem('mindoraUser')
      return storedUser ? JSON.parse(storedUser) : null
    } catch (error) {
      console.error('Unable to load user:', error)
      return null
    }
  })

  const [notes, setNotes] = useState([])
  const [selectedNote, setSelectedNote] = useState(null)

  const [activeFolder, setActiveFolder] = useState('All')
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  const [showSettings, setShowSettings] = useState(false)

  const editorRef = useRef(null)
  const saveTimerRef = useRef(null)
  const savedRangeRef = useRef(null)
  const editorNoteIdRef = useRef(null)

  useEffect(() => {
    if (!selectedNote || !editorRef.current) {
      editorNoteIdRef.current = null
      return
    }

    if (editorNoteIdRef.current === selectedNote._id) {
      return
    }

    editorNoteIdRef.current = selectedNote._id

    const content = selectedNote.htmlContent
      ? sanitizeHTML(selectedNote.htmlContent)
      : selectedNote.content
        ? `<p>${escapeHTML(selectedNote.content).replace(/\n/g, '<br>')}</p>`
        : ''

    editorRef.current.innerHTML = content
  }, [selectedNote])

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

    const loadNotes = async () => {
      try {
        const data = await apiRequest(NOTES_API)

        if (!cancelled) {
          setNotes(Array.isArray(data) ? data : [])
          setSelectedNote(
            Array.isArray(data) && data.length > 0 ? data[0] : null,
          )
        }
      } catch (error) {
        console.error('Fetch notes error:', error)

        if (!cancelled) {
          alert(error.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadNotes()

    return () => {
      cancelled = true
    }
  }, [apiRequest])

  const filteredNotes = notes.filter((note) => {
    const matchesFolder =
      activeFolder === 'All' ||
      (note.folder || note.subject || 'General') === activeFolder

    const searchText = search.toLowerCase()

    const matchesSearch =
      !searchText ||
      note.title?.toLowerCase().includes(searchText) ||
      note.content?.toLowerCase().includes(searchText) ||
      htmlToText(note.htmlContent || '').toLowerCase().includes(searchText)

    return matchesFolder && matchesSearch
  })

  const selectNote = (note) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
    }

    setSelectedNote(note)
    setDirty(false)
    setShowSettings(false)
  }

  const createNote = async (folder = 'General') => {
    try {
      const newNote = await apiRequest(NOTES_API, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Untitled Note',
          content: '',
          htmlContent: '',
          subject: folder,
          folder,
          paperStyle: 'lined',
          pageColor: '#ffffff',
          fontFamily: 'Inter',
          fontSize: '16px',
          textColor: '#1e293b',
          showMarginLine: true,
          isQuickNote: folder === 'Quick Notes',
        }),
      })

      setNotes((previous) => [newNote, ...previous])
      setSelectedNote(newNote)
      setActiveFolder('All')
      setSearch('')
      setDirty(false)
      setShowSettings(false)
    } catch (error) {
      console.error('Create note error:', error)
      alert(error.message)
    }
  }

  const updateSelectedNote = (changes) => {
    if (!selectedNote) return

    setSelectedNote((previous) => ({
      ...previous,
      ...changes,
    }))

    setDirty(true)
  }

  const saveNote = useCallback(
    async (note) => {
      if (!note?._id) return

      try {
        setSaving(true)

        const cleanHTML = sanitizeHTML(note.htmlContent || '')
        const plainText = htmlToText(cleanHTML)

        const updatedNote = await apiRequest(`${NOTES_API}/${note._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: note.title || 'Untitled Note',
            content: plainText,
            htmlContent: cleanHTML,
            subject: note.subject || note.folder || 'General',
            folder: note.folder || note.subject || 'General',
            paperStyle: note.paperStyle || 'lined',
            pageColor: note.pageColor || '#ffffff',
            fontFamily: note.fontFamily || 'Inter',
            fontSize: note.fontSize || '16px',
            textColor: note.textColor || '#1e293b',
            showMarginLine: note.showMarginLine !== false,
            isQuickNote: Boolean(note.isQuickNote),
          }),
        })

        setNotes((previous) =>
          previous.map((item) =>
            item._id === updatedNote._id ? updatedNote : item,
          ),
        )

        setSelectedNote((previous) => {
          if (previous?._id !== updatedNote._id) {
            return previous
          }

          return updatedNote
        })

        setDirty(false)
      } catch (error) {
        console.error('Save note error:', error)
        alert(`Unable to save note: ${error.message}`)
      } finally {
        setSaving(false)
      }
    },
    [apiRequest],
  )

  useEffect(() => {
    if (!dirty || !selectedNote?._id) return

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
    }

    const noteToSave = selectedNote

    saveTimerRef.current = setTimeout(() => {
      saveNote(noteToSave)
    }, 1000)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
      }
    }
  }, [selectedNote, dirty, saveNote])

  const handleManualSave = async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
    }

    if (selectedNote) {
      await saveNote(selectedNote)
    }
  }

  const deleteNote = async () => {
    if (!selectedNote?._id) return

    const confirmed = window.confirm(
      `Delete "${selectedNote.title}"? This action cannot be undone.`,
    )

    if (!confirmed) return

    try {
      await apiRequest(`${NOTES_API}/${selectedNote._id}`, {
        method: 'DELETE',
      })

      const remainingNotes = notes.filter(
        (note) => note._id !== selectedNote._id,
      )

      setNotes(remainingNotes)
      setSelectedNote(remainingNotes[0] || null)
      setDirty(false)
    } catch (error) {
      console.error('Delete note error:', error)
      alert(error.message)
    }
  }

  const saveEditorSelection = () => {
    const editor = editorRef.current
    const selection = window.getSelection()

    if (!editor || !selection || selection.rangeCount === 0) {
      return
    }

    const range = selection.getRangeAt(0)

    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange()
    }
  }

  const handleEditorInput = () => {
    if (!editorRef.current || !selectedNote) return

    const cleanHTML = sanitizeHTML(editorRef.current.innerHTML)

    updateSelectedNote({
      htmlContent: cleanHTML,
      content: htmlToText(cleanHTML),
    })
  }

  const formatText = (command, value = null) => {
    const editor = editorRef.current

    if (!editor) return

    editor.focus()

    const selection = window.getSelection()

    if (!selection) return

    if (savedRangeRef.current) {
      selection.removeAllRanges()
      selection.addRange(savedRangeRef.current)
    }

    if (
      selection.rangeCount === 0 ||
      !editor.contains(selection.getRangeAt(0).commonAncestorContainer)
    ) {
      return
    }

    document.execCommand(command, false, value)
    saveEditorSelection()
    handleEditorInput()
  }

  const changeFolder = (folder) => {
    updateSelectedNote({
      folder,
      subject: folder,
      isQuickNote: folder === 'Quick Notes',
    })
  }

  const exportTXT = () => {
    if (!selectedNote) return

    const content = [
      selectedNote.title,
      '',
      htmlToText(selectedNote.htmlContent || selectedNote.content || ''),
    ].join('\n')

    const blob = new Blob([content], {
      type: 'text/plain;charset=utf-8',
    })

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedNote.title || 'Mindora Note'}.txt`

    document.body.appendChild(link)
    link.click()
    link.remove()

    URL.revokeObjectURL(url)
  }

  const exportPDF = () => {
    if (!selectedNote) return

    const content = sanitizeHTML(selectedNote.htmlContent || '')

    const printWindow = window.open('', '_blank')

    if (!printWindow) {
      alert('Please allow pop-ups to export your note.')
      return
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${escapeHTML(selectedNote.title || 'Mindora Note')}</title>

          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 40px;
              color: #1e293b;
              line-height: 1.7;
            }

            h1 {
              font-size: 26px;
              margin-bottom: 24px;
            }

            .note-content {
              white-space: normal;
              overflow-wrap: break-word;
            }
          </style>
        </head>

        <body>
          <h1>${escapeHTML(selectedNote.title || 'Untitled Note')}</h1>

          <div class="note-content">${content}</div>

          <script>
            window.onload = function () {
              window.print();
            };
          </script>
        </body>
      </html>
    `)

    printWindow.document.close()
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

  const getFolderCount = (folder) => {
    if (folder === 'All') return notes.length

    return notes.filter(
      (note) => (note.folder || note.subject || 'General') === folder,
    ).length
  }

  const formatDate = (date) => {
    if (!date) return ''

    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const plainText = selectedNote
    ? htmlToText(selectedNote.htmlContent || '')
    : ''
  const charCount = plainText.trim().length
  const wordCount = plainText.trim()
    ? plainText.trim().split(/\s+/).length
    : 0

  return (
    <AppShell
      activePage="notes"
      user={user}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
    >
      <main className="mindora-shell-content notes-content">
        <div className="mindora-page-header notes-heading">
          <div>
            <span className="mindora-eyebrow">YOUR PERSONAL NOTEBOOK</span>
            <h1>My Notes</h1>
            <p>
              Capture lecture insights, organize study outlines, and keep every
              thought in one structured notebook.
            </p>
          </div>

          <button
            type="button"
            className="ui-btn ui-btn-primary notes-primary-btn"
            onClick={() =>
              createNote(activeFolder === 'All' ? 'General' : activeFolder)
            }
          >
            <Icon name="plus" size={16} />
            <span>New Note</span>
          </button>
        </div>

        <div className="notes-workspace">
          {/* Notes Library */}
          <section className="notes-library">
            <div className="notes-library-header">
              <h2>Notebook</h2>

              <button
                type="button"
                className="notes-add-icon"
                title="Create a note"
                aria-label="Create a note"
                onClick={() =>
                  createNote(activeFolder === 'All' ? 'General' : activeFolder)
                }
              >
                <Icon name="plus" size={16} />
              </button>
            </div>

            <div className="notes-search">
              <Icon name="search" size={15} />
              <input
                type="text"
                placeholder="Search your notes..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="notes-folder-section">
              <div className="notes-section-label">FOLDERS</div>

              <div className="notes-folder-list">
                {FOLDERS.map((folder) => (
                  <button
                    key={folder}
                    type="button"
                    className={`notes-folder-item ${
                      activeFolder === folder ? 'active' : ''
                    }`}
                    onClick={() => setActiveFolder(folder)}
                  >
                    <span className="notes-folder-icon">
                      <Icon
                        name={folder === 'All' ? 'layers' : 'folder'}
                        size={15}
                      />
                    </span>

                    <span className="notes-folder-name">{folder}</span>

                    <span className="notes-folder-count">
                      {getFolderCount(folder)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="notes-list-section">
              <div className="notes-section-label">
                YOUR PAGES ({filteredNotes.length})
              </div>

              {loading ? (
                <div className="notes-empty-state">Loading notes...</div>
              ) : filteredNotes.length === 0 ? (
                <div className="notes-empty-state">
                  <div className="notes-empty-icon">
                    <Icon name="notes" size={20} />
                  </div>
                  <p>No notes found.</p>
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary ui-btn-sm"
                    onClick={() =>
                      createNote(
                        activeFolder === 'All' ? 'General' : activeFolder,
                      )
                    }
                  >
                    Create your first note
                  </button>
                </div>
              ) : (
                <div className="notes-list-items">
                  {filteredNotes.map((note) => (
                    <button
                      key={note._id}
                      type="button"
                      className={`notes-list-item ${
                        selectedNote?._id === note._id ? 'selected' : ''
                      }`}
                      onClick={() => selectNote(note)}
                    >
                      <div className="notes-list-item-title">
                        {note.title || 'Untitled Note'}
                      </div>

                      <div className="notes-list-item-preview">
                        {htmlToText(note.htmlContent || note.content || '') ||
                          'Start writing your thoughts...'}
                      </div>

                      <div className="notes-list-item-footer">
                        <span className="notes-list-folder-tag">
                          {note.folder || note.subject || 'General'}
                        </span>
                        <span>{formatDate(note.updatedAt)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Editor */}
          <section className="notes-editor-area">
            {!selectedNote ? (
              <div className="notes-no-selection">
                <div className="notes-no-selection-icon">
                  <Icon name="notes" size={28} />
                </div>

                <h2>Your notebook is ready.</h2>
                <p>
                  Create a new page or select an existing note to start writing.
                </p>

                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={() => createNote('General')}
                >
                  <Icon name="plus" size={16} />
                  <span>Create Note</span>
                </button>
              </div>
            ) : (
              <>
                <div className="notes-editor-header">
                  <div className="notes-editor-heading">
                    <span className="notes-editor-category">
                      {selectedNote.folder || selectedNote.subject || 'General'}
                    </span>

                    <span
                      className={`notes-save-status ${
                        saving ? 'is-saving' : dirty ? 'is-dirty' : 'is-saved'
                      }`}
                    >
                      {saving ? (
                        'Saving...'
                      ) : dirty ? (
                        'Unsaved changes'
                      ) : (
                        <>
                          <Icon name="check" size={12} /> Saved
                        </>
                      )}
                    </span>
                  </div>

                  <div className="notes-editor-actions">
                    <button
                      type="button"
                      className="notes-secondary-btn"
                      onClick={handleManualSave}
                      disabled={saving}
                    >
                      Save
                    </button>

                    <button
                      type="button"
                      className="notes-secondary-btn"
                      onClick={exportTXT}
                      title="Export as TXT"
                    >
                      TXT
                    </button>

                    <button
                      type="button"
                      className="notes-secondary-btn"
                      onClick={exportPDF}
                      title="Export as PDF"
                    >
                      PDF
                    </button>

                    <button
                      type="button"
                      className={`notes-secondary-btn notes-settings-toggle ${
                        showSettings ? 'active' : ''
                      }`}
                      onClick={() => setShowSettings((previous) => !previous)}
                      title="Paper & page settings"
                      aria-expanded={showSettings}
                    >
                      <Icon name="settings" size={14} />
                      <span>Style</span>
                    </button>

                    <button
                      type="button"
                      className="notes-delete-btn"
                      onClick={deleteNote}
                      title="Delete note"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>

                {showSettings && (
                  <div className="notes-settings-panel">
                    <div className="notes-setting-group">
                      <label>Folder</label>
                      <select
                        value={selectedNote.folder || 'General'}
                        onChange={(event) => changeFolder(event.target.value)}
                      >
                        {FOLDERS.filter((folder) => folder !== 'All').map(
                          (folder) => (
                            <option key={folder} value={folder}>
                              {folder}
                            </option>
                          ),
                        )}
                      </select>
                    </div>

                    <div className="notes-setting-group">
                      <label>Paper style</label>
                      <select
                        value={selectedNote.paperStyle || 'lined'}
                        onChange={(event) =>
                          updateSelectedNote({ paperStyle: event.target.value })
                        }
                      >
                        {PAPER_STYLES.map((style) => (
                          <option key={style.id} value={style.id}>
                            {style.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="notes-setting-group">
                      <label>Font</label>
                      <select
                        value={selectedNote.fontFamily || 'Inter'}
                        onChange={(event) =>
                          updateSelectedNote({ fontFamily: event.target.value })
                        }
                      >
                        {FONT_OPTIONS.map((font) => (
                          <option key={font} value={font}>
                            {font}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="notes-setting-group">
                      <label>Text size</label>
                      <select
                        value={selectedNote.fontSize || '16px'}
                        onChange={(event) =>
                          updateSelectedNote({ fontSize: event.target.value })
                        }
                      >
                        <option value="14px">Small</option>
                        <option value="16px">Medium</option>
                        <option value="18px">Large</option>
                        <option value="20px">Extra Large</option>
                      </select>
                    </div>

                    <div className="notes-setting-group">
                      <label>Paper tint</label>
                      <div className="notes-color-options">
                        {PAGE_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            className={`notes-color-option ${
                              selectedNote.pageColor === color ? 'selected' : ''
                            }`}
                            style={{ backgroundColor: color }}
                            onClick={() =>
                              updateSelectedNote({ pageColor: color })
                            }
                            title={color}
                            aria-label={`Select paper color ${color}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="notes-setting-group">
                      <label>Ink color</label>
                      <input
                        type="color"
                        value={selectedNote.textColor || '#1e293b'}
                        onChange={(event) =>
                          updateSelectedNote({ textColor: event.target.value })
                        }
                      />
                    </div>

                    <label className="notes-margin-toggle">
                      <input
                        type="checkbox"
                        checked={selectedNote.showMarginLine !== false}
                        onChange={(event) =>
                          updateSelectedNote({
                            showMarginLine: event.target.checked,
                          })
                        }
                      />
                      <span>Margin line</span>
                    </label>
                  </div>
                )}

                <div className="notes-title-area">
                  <input
                    type="text"
                    className="notes-title-input"
                    value={selectedNote.title || ''}
                    placeholder="Untitled Note"
                    onChange={(event) =>
                      updateSelectedNote({ title: event.target.value })
                    }
                  />

                  <span className="notes-last-edited">
                    Edited {formatDate(selectedNote.updatedAt) || 'just now'}
                  </span>
                </div>

                <div className="notes-toolbar" role="toolbar" aria-label="Text formatting">
                  <button
                    type="button"
                    title="Bold"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('bold')}
                  >
                    <b>B</b>
                  </button>

                  <button
                    type="button"
                    title="Italic"
                    onMouseDown={(event) => {
                      event.preventDefault()
                      formatText('italic')
                    }}
                  >
                    <i>I</i>
                  </button>

                  <button
                    type="button"
                    title="Underline"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('underline')}
                  >
                    <u>U</u>
                  </button>

                  <span className="notes-toolbar-divider" />

                  <button
                    type="button"
                    title="Bulleted list"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('insertUnorderedList')}
                  >
                    <Icon name="list" size={15} />
                    <span>Bullets</span>
                  </button>

                  <button
                    type="button"
                    title="Numbered list"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('insertOrderedList')}
                  >
                    <Icon name="list-ordered" size={15} />
                    <span>Numbered</span>
                  </button>

                  <span className="notes-toolbar-divider" />

                  <button
                    type="button"
                    title="Align left"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('justifyLeft')}
                  >
                    <Icon name="align-left" size={15} />
                  </button>

                  <button
                    type="button"
                    title="Align center"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('justifyCenter')}
                  >
                    <Icon name="align-center" size={15} />
                  </button>

                  <button
                    type="button"
                    title="Align right"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('justifyRight')}
                  >
                    <Icon name="align-right" size={15} />
                  </button>

                  <button
                    type="button"
                    title="Justify"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('justifyFull')}
                  >
                    <Icon name="align-justify" size={15} />
                  </button>

                  <span className="notes-toolbar-divider" />

                  <button
                    type="button"
                    title="Clear formatting"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatText('removeFormat')}
                  >
                    Clear
                  </button>
                </div>

                <div
                  className={`notes-paper notes-paper-${selectedNote.paperStyle || 'lined'}`}
                  style={{
                    backgroundColor: selectedNote.pageColor || '#ffffff',
                  }}
                >
                  {selectedNote.showMarginLine !== false && (
                    <div className="notes-paper-margin" />
                  )}

                  <div
                    key={selectedNote._id}
                    ref={editorRef}
                    className="notes-rich-editor"
                    contentEditable
                    suppressContentEditableWarning
                    spellCheck
                    data-placeholder="Start writing your notes here..."
                    style={{
                      fontFamily: selectedNote.fontFamily || 'Inter',
                      fontSize: selectedNote.fontSize || '16px',
                      color: selectedNote.textColor || '#1e293b',
                    }}
                    onMouseUp={saveEditorSelection}
                    onKeyUp={saveEditorSelection}
                    onInput={() => {
                      handleEditorInput()
                      saveEditorSelection()
                    }}
                  />
                </div>

                <div className="notes-editor-footer">
                  <span>
                    {wordCount} {wordCount === 1 ? 'word' : 'words'} ·{' '}
                    {charCount} characters
                  </span>

                  <span>Mindora Notebook</span>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </AppShell>
  )
}

export default Notes
