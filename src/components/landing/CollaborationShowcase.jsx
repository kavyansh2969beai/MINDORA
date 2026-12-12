import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Icon from '../ui/Icons'
import { COLLABORATION_SCENARIOS } from './landingData'
import { ATELIER_EASE } from './motionConfig'
import { MaskedHeading, StaggeredParagraph } from './ScrollRevealText'

gsap.registerPlugin(ScrollTrigger)

function CollaborationShowcase({ onOpenAuth }) {
  const [activeId, setActiveId] = useState(COLLABORATION_SCENARIOS[0].id)
  const panelRef = useRef(null)
  const previewCardRef = useRef(null)

  const scenario =
    COLLABORATION_SCENARIOS.find((item) => item.id === activeId) ||
    COLLABORATION_SCENARIOS[0]

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          panel,
          {
            clipPath: 'inset(8% 0% 0% 0% round 24px)',
            scale: 0.975,
            opacity: 0,
          },
          {
            clipPath: 'inset(0% 0% 0% 0% round 24px)',
            scale: 1,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: panel,
              start: 'top 84%',
              once: true,
            },
          },
        )

        if (previewCardRef.current) {
          gsap.fromTo(
            previewCardRef.current,
            { y: 16 },
            {
              y: -16,
              ease: 'none',
              scrollTrigger: {
                trigger: panel,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.8,
              },
            },
          )
        }
      }, panel)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [])

  return (
    <section id="collaboration" className="section section-anchor">
      <div className="page-container">
        <div className="collab-header">
          <div className="section-heading collab-heading">
            <span className="section-label">COLLABORATION SHOWCASE</span>
            <MaskedHeading
              leadText="Learning feels different when"
              accentText="you build momentum together."
            />
            <StaggeredParagraph text="See how Mindora ties communities, shared resources, projects, and chats into one continuous academic loop." />
          </div>

          <div
            className="collab-tabs"
            role="tablist"
            aria-label="Collaboration workflows"
          >
            {COLLABORATION_SCENARIOS.map((item) => {
              const selected = item.id === activeId
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`collab-tab-btn ${selected ? 'is-active' : ''}`}
                  onClick={() => setActiveId(item.id)}
                >
                  <Icon name={item.icon} size={15} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div ref={panelRef} className="collab-panel">
          <AnimatePresence mode="wait">
            <motion.div
              key={scenario.id}
              className="collab-panel-grid"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: ATELIER_EASE }}
            >
              <div className="collab-copy">
                <span className="collab-eyebrow">{scenario.eyebrow}</span>
                <h3>{scenario.title}</h3>
                <p>{scenario.description}</p>

                <ul className="collab-points">
                  {scenario.points.map((point) => (
                    <li key={point}>
                      <span className="collab-point-icon">
                        <Icon name="check" size={13} />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => onOpenAuth('register')}
                >
                  Join your peers on Mindora
                  <Icon name="arrow-right" size={15} />
                </button>
              </div>

              <div ref={previewCardRef} className="collab-preview-card">
                <div className="collab-preview-topbar">
                  <div className="collab-channel-title">
                    <Icon name={scenario.icon} size={15} />
                    <strong>{scenario.mockup.channel}</strong>
                  </div>
                  <span className="collab-members-pill">
                    <span className="status-dot" />
                    {scenario.mockup.members}
                  </span>
                </div>

                <div className="collab-thread-body">
                  <div className="collab-post-meta">
                    <div className="collab-avatar">
                      {scenario.mockup.postAuthor.charAt(0)}
                    </div>
                    <div>
                      <div className="collab-author-line">
                        <strong>{scenario.mockup.postAuthor}</strong>
                        <span className="collab-role-badge">
                          {scenario.mockup.postBadge}
                        </span>
                      </div>
                      <span className="collab-time">
                        {scenario.mockup.postTime}
                      </span>
                    </div>
                  </div>

                  <p className="collab-post-text">{scenario.mockup.postBody}</p>

                  <div className="collab-attachment-chip">
                    <Icon name="paperclip" size={14} />
                    <span>{scenario.mockup.attachment}</span>
                  </div>

                  <div className="collab-replies">
                    {scenario.mockup.replies.map((reply) => (
                      <div className="collab-reply-row" key={reply.author}>
                        <strong>{reply.author}</strong>
                        <span>{reply.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

export default CollaborationShowcase
