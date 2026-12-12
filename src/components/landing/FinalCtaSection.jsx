import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Icon from '../ui/Icons'
import { MaskedHeading } from './ScrollRevealText'

gsap.registerPlugin(ScrollTrigger)

function FinalCtaSection({ onOpenAuth }) {
  const panelRef = useRef(null)

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: panel,
            start: 'top 84%',
            once: true,
          },
        })

        tl.fromTo(
          panel,
          { y: 24, opacity: 0, scale: 0.985 },
          { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: 'power3.out' },
        )
          .fromTo(
            panel.querySelector('.cta-supporting-text'),
            { y: 14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' },
            '-=0.25',
          )
          .fromTo(
            panel.querySelector('.cta-actions'),
            { y: 12, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out' },
            '-=0.22',
          )
          .fromTo(
            panel.querySelector('.cta-decoration'),
            { scale: 0.85, rotate: -12, opacity: 0 },
            {
              scale: 1,
              rotate: 0,
              opacity: 1,
              duration: 0.6,
              ease: 'power3.out',
            },
            '-=0.35',
          )
      }, panel)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [])

  return (
    <section className="cta-section">
      <div className="page-container">
        <div ref={panelRef} className="cta-panel">
          <div className="cta-content">
            <span className="cta-label">STUDY SMARTER, TOGETHER</span>

            <MaskedHeading
              leadText="Bring clarity and community"
              accentText="to every semester."
            />

            <p className="cta-supporting-text">
              Create your Mindora workspace in seconds—connect with peers,
              organize notebooks and tasks, share resources, and grow together.
            </p>

            <div className="cta-actions">
              <button
                type="button"
                className="button button-white button-large"
                onClick={() => onOpenAuth('register')}
              >
                Get started free
                <Icon name="arrow-right" size={16} />
              </button>

              <button
                type="button"
                className="button button-cta-outline button-large"
                onClick={() => onOpenAuth('login')}
              >
                Log in to workspace
              </button>
            </div>
          </div>

          <div className="cta-decoration" aria-hidden="true">
            <div className="cta-ring-outer" />
            <div className="cta-center-mark">M</div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default FinalCtaSection
