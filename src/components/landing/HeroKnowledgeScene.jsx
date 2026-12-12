import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import Icon from '../ui/Icons'
import HeroFallbackVisual from './HeroFallbackVisual'

const HeroKnowledgeCanvas = lazy(() => import('./HeroKnowledgeCanvas'))

const WORKSPACE_OBJECTS = [
  {
    id: 'laptop',
    label: 'Study Workspace',
    icon: 'projects',
    detail: 'Live dashboard syncing notes, communities, and Scholar XP progress',
  },
  {
    id: 'notebook',
    label: 'Open Notebook',
    icon: 'notes',
    detail: 'Lined, grid, and dotted paper notebooks with clean PDF & TXT export',
  },
  {
    id: 'documents',
    label: 'PDF & Resource Cards',
    icon: 'resources',
    detail: 'Upload, preview, and download curated notes & question papers',
  },
  {
    id: 'books',
    label: 'Books & Stationery',
    icon: 'book',
    detail: 'Course study stacks paired with tasks, calendar deadlines, and AI help',
  },
]

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function detectWebGLSupport() {
  if (typeof window === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

function HeroKnowledgeScene({ isDark }) {
  const containerRef = useRef(null)
  const [activeId, setActiveId] = useState('laptop')
  const [hoveredId, setHoveredId] = useState(null)
  const [inView, setInView] = useState(true)

  const [capabilities, setCapabilities] = useState(() => ({
    webgl: detectWebGLSupport(),
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isCompactScreen:
      typeof window !== 'undefined' && window.innerWidth < 768,
  }))

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const updateCapabilities = () => {
      setCapabilities((prev) => ({
        ...prev,
        reducedMotion: motionQuery.matches,
        isCompactScreen: window.innerWidth < 768,
      }))
    }

    motionQuery.addEventListener('change', updateCapabilities)
    window.addEventListener('resize', updateCapabilities)

    return () => {
      motionQuery.removeEventListener('change', updateCapabilities)
      window.removeEventListener('resize', updateCapabilities)
      document.body.style.cursor = ''
    }
  }, [])

  useEffect(() => {
    const element = containerRef.current
    if (!element || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
      },
      { threshold: 0.05 },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const activeItem =
    WORKSPACE_OBJECTS.find((item) => item.id === (hoveredId || activeId)) ||
    WORKSPACE_OBJECTS[0]

  const canRender3D =
    capabilities.webgl &&
    !capabilities.reducedMotion &&
    !capabilities.isCompactScreen

  if (!canRender3D) {
    return <HeroFallbackVisual compact={capabilities.isCompactScreen} />
  }

  return (
    <div ref={containerRef} className="hero-3d-stage">
      <div className="hero-3d-header">
        <span className="hero-3d-badge">
          <span className="status-dot" />
          3D Study Workspace
        </span>

        <div className="hero-3d-pills" role="tablist" aria-label="Inspect 3D study objects">
          {WORKSPACE_OBJECTS.map((item) => {
            const isSelected = activeId === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`hero-3d-pill ${isSelected ? 'is-selected' : ''}`}
                onClick={() => setActiveId(item.id)}
              >
                <Icon name={item.icon} size={13} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="hero-3d-canvas-wrap">
        <CanvasErrorBoundary fallback={<HeroFallbackVisual />}>
          <Suspense fallback={<HeroFallbackVisual />}>
            <HeroKnowledgeCanvas
              isDark={isDark}
              inView={inView}
              activeId={activeId}
              hoveredId={hoveredId}
              onSelect={setActiveId}
              onHover={setHoveredId}
            />
          </Suspense>
        </CanvasErrorBoundary>
      </div>

      <div className="hero-3d-inspector">
        <div className="hero-3d-inspector-icon">
          <Icon name={activeItem.icon} size={16} />
        </div>
        <div className="hero-3d-inspector-copy">
          <strong>{activeItem.label}</strong>
          <p>{activeItem.detail}</p>
        </div>
        <span className="hero-3d-hint">Move cursor · Click objects</span>
      </div>
    </div>
  )
}

export default HeroKnowledgeScene
