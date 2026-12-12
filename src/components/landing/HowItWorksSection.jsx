import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Icon from '../ui/Icons'
import { JOURNEY_STEPS } from './landingData'
import { MaskedHeading, StaggeredParagraph } from './ScrollRevealText'

gsap.registerPlugin(ScrollTrigger)

function HowItWorksSection() {
  const timelineRef = useRef(null)
  const spineRef = useRef(null)

  useEffect(() => {
    const timeline = timelineRef.current
    const spine = spineRef.current
    if (!timeline || !spine) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // Scroll-driven timeline progress line
        gsap.fromTo(
          spine,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: timeline,
              start: 'top 76%',
              end: 'bottom 70%',
              scrub: 0.5,
            },
          },
        )

        // Progressive reveal of each storytelling step
        const stepRows = timeline.querySelectorAll('.journey-timeline-item')
        stepRows.forEach((row) => {
          const card = row.querySelector('.journey-card')
          const marker = row.querySelector('.journey-step-marker')

          gsap.fromTo(
            card,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: row,
                start: 'top 84%',
                once: true,
              },
            },
          )

          gsap.fromTo(
            marker,
            { scale: 0.72, opacity: 0.4 },
            {
              scale: 1,
              opacity: 1,
              duration: 0.42,
              ease: 'back.out(1.6)',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: row,
                start: 'top 82%',
                once: true,
              },
            },
          )
        })
      }, timeline)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [])

  return (
    <section
      id="how-it-works"
      className="section section-muted section-anchor"
    >
      <div className="page-container">
        <div className="journey-story-layout">
          <div className="journey-sticky-intro">
            <div className="section-heading journey-heading">
              <span className="section-label">HOW MINDORA WORKS</span>
              <MaskedHeading
                leadText="From day one to mastery,"
                accentText="six natural steps."
              />
              <StaggeredParagraph text="Follow a clear student journey designed to replace isolated studying with steady, collaborative academic progress." />
            </div>

            <div className="journey-summary-box">
              <div className="journey-summary-row">
                <Icon name="compass" size={16} />
                <span>Progressive study path from signup to Scholar XP</span>
              </div>
              <div className="journey-summary-row">
                <Icon name="layers" size={16} />
                <span>Every step connects directly inside your Mindora workspace</span>
              </div>
            </div>
          </div>

          <div ref={timelineRef} className="journey-timeline">
            <div className="journey-spine-track" aria-hidden="true">
              <div ref={spineRef} className="journey-spine-fill" />
            </div>

            {JOURNEY_STEPS.map((step) => (
              <div className="journey-timeline-item" key={step.number}>
                <div className="journey-step-marker" aria-hidden="true">
                  <span>{step.number}</span>
                </div>

                <article className="journey-card">
                  <div className="journey-card-top">
                    <span className="journey-step-tag">{step.tag}</span>
                    <span className="journey-icon-badge">
                      <Icon name={step.icon} size={17} />
                    </span>
                  </div>

                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default HowItWorksSection
