import { useState } from 'react'
import Icon from '../ui/Icons'

const FALLBACK_NODES = [
  {
    id: 'notes',
    icon: 'notes',
    title: 'Smart Notes',
    subtitle: 'Lined, grid & dotted paper',
    badge: 'PDF / TXT',
    tone: 'accent',
  },
  {
    id: 'resources',
    icon: 'resources',
    title: 'Resource Hub',
    subtitle: 'Shared notes & +20 XP',
    badge: 'Scholar XP',
    tone: 'sea',
  },
  {
    id: 'communities',
    icon: 'communities',
    title: 'Communities',
    subtitle: 'Subject study circles',
    badge: 'Live peers',
    tone: 'purple',
  },
  {
    id: 'tasks',
    icon: 'calendar',
    title: 'Tasks & Calendar',
    subtitle: 'Deadlines & projects synced',
    badge: 'On track',
    tone: 'success',
  },
]

function HeroFallbackVisual({ compact = false }) {
  const [activeId, setActiveId] = useState('notes')
  const activeNode =
    FALLBACK_NODES.find((node) => node.id === activeId) || FALLBACK_NODES[0]

  return (
    <div
      className={`hero-atelier-fallback ${compact ? 'is-compact' : ''}`}
      aria-label="Mindora connected study workspace preview"
    >
      <div className="atelier-fallback-grid-bg" aria-hidden="true" />

      <div className="atelier-fallback-header">
        <div className="atelier-fallback-brand">
          <span className="mini-brand-mark">M</span>
          <span>Mindora Atelier</span>
        </div>
        <span className="atelier-fallback-pill">
          <span className="status-dot" />
          Connected workflow
        </span>
      </div>

      <div className="atelier-fallback-orbit">
        <div className="atelier-fallback-core">
          <div className="atelier-core-badge">M</div>
          <strong>Study Core</strong>
          <span>{activeNode.title}</span>
        </div>

        <div className="atelier-fallback-nodes">
          {FALLBACK_NODES.map((node) => {
            const selected = node.id === activeId
            return (
              <button
                key={node.id}
                type="button"
                className={`atelier-node-card tone-${node.tone} ${
                  selected ? 'is-selected' : ''
                }`}
                onClick={() => setActiveId(node.id)}
              >
                <div className="atelier-node-top">
                  <span className="atelier-node-icon">
                    <Icon name={node.icon} size={16} />
                  </span>
                  <span className="atelier-node-badge">{node.badge}</span>
                </div>
                <strong>{node.title}</strong>
                <span>{node.subtitle}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="atelier-fallback-footer">
        <Icon name={activeNode.icon} size={15} />
        <span>
          <strong>{activeNode.title}:</strong> {activeNode.subtitle}
        </span>
      </div>
    </div>
  )
}

export default HeroFallbackVisual
