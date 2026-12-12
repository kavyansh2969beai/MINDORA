import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Icon from '../ui/Icons'
import { OVERVIEW_PILLARS } from './landingData'
import { ATELIER_EASE } from './motionConfig'
import { MaskedHeading, StaggeredParagraph } from './ScrollRevealText'

gsap.registerPlugin(ScrollTrigger)

function PlatformOverview({ onOpenAuth }) {
  const [activeId, setActiveId] = useState(OVERVIEW_PILLARS[0].id)
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const mockupRef = useRef(null)

  const activePillar =
    OVERVIEW_PILLARS.find((item) => item.id === activeId) || OVERVIEW_PILLARS[0]

  useEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    if (!section || !stage) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          stage,
          {
            clipPath: 'inset(10% 0% 0% 0% round 22px)',
            scale: 0.97,
            opacity: 0,
          },
          {
            clipPath: 'inset(0% 0% 0% 0% round 22px)',
            scale: 1,
            opacity: 1,
            duration: 0.75,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: stage,
              start: 'top 84%',
              once: true,
            },
          },
        )

        gsap.fromTo(
          section.querySelectorAll('.overview-pillar-tab'),
          { x: -18, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.52,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section.querySelector('.overview-pillar-list'),
              start: 'top 85%',
              once: true,
            },
          },
        )

        if (mockupRef.current) {
          gsap.fromTo(
            mockupRef.current,
            { y: 14 },
            {
              y: -14,
              ease: 'none',
              scrollTrigger: {
                trigger: stage,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.7,
              },
            },
          )
        }
      }, section)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      id="overview"
      className="section section-muted section-anchor"
    >
      <div className="page-container">
        <div className="overview-header-row">
          <div className="section-heading overview-heading">
            <span className="section-label">PLATFORM OVERVIEW</span>
            <MaskedHeading
              leadText="Multiple academic workflows,"
              accentText="one calm atelier."
            />
            <StaggeredParagraph text="Instead of bouncing between separate chat apps, scattered PDFs, and forgotten to-do lists, Mindora connects every part of student life inside a single workspace." />
          </div>

          <div className="overview-summary-strip">
            <div className="overview-stat-chip">
              <strong>9</strong>
              <span>Connected study tools</span>
            </div>
            <div className="overview-stat-chip">
              <strong>6</strong>
              <span>Scholar XP ranks</span>
            </div>
            <div className="overview-stat-chip">
              <strong>1</strong>
              <span>Unified workspace</span>
            </div>
          </div>
        </div>

        <div className="overview-bento">
          <div
            className="overview-pillar-list"
            role="tablist"
            aria-label="Platform capabilities"
          >
            {OVERVIEW_PILLARS.map((pillar, idx) => {
              const selected = pillar.id === activeId
              return (
                <button
                  key={pillar.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`overview-pillar-tab ${selected ? 'is-active' : ''}`}
                  onClick={() => setActiveId(pillar.id)}
                >
                  <div className="overview-tab-top">
                    <span className="overview-tab-index">0{idx + 1}</span>
                    <span className="overview-tab-eyebrow">
                      {pillar.eyebrow}
                    </span>
                  </div>
                  <h3>{pillar.label}</h3>
                  <p>{pillar.description}</p>
                </button>
              )
            })}
          </div>

          <div ref={stageRef} className="overview-stage">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePillar.id}
                className="overview-stage-inner"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: ATELIER_EASE }}
              >
                <div className="overview-stage-copy">
                  <span className="overview-stage-tag">
                    {activePillar.eyebrow}
                  </span>
                  <h3>{activePillar.title}</h3>

                  <ul className="overview-checklist">
                    {activePillar.highlights.map((point) => (
                      <li key={point}>
                        <span className="overview-check-dot">
                          <Icon name="check" size={13} />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className="text-link"
                    onClick={() => onOpenAuth('register')}
                  >
                    Step into the workspace
                    <Icon name="arrow-right" size={15} />
                  </button>
                </div>

                <div ref={mockupRef} className="overview-mockup-window">
                  <div className="overview-mockup-bar">
                    <span className="overview-mockup-title">
                      {activePillar.preview.header}
                    </span>
                    <span className="overview-mockup-badge">
                      <span className="status-dot" />
                      {activePillar.preview.badge}
                    </span>
                  </div>

                  <div className="overview-mockup-rows">
                    {activePillar.preview.rows.map((row) => (
                      <div className="overview-mockup-row" key={row.title}>
                        <div>
                          <strong>{row.title}</strong>
                          <span>{row.meta}</span>
                        </div>
                        <span className="overview-row-pill">{row.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}

export default PlatformOverview
