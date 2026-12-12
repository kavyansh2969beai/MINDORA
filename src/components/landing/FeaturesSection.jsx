import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Icon from '../ui/Icons'
import { FEATURES } from './landingData'
import { ATELIER_EASE } from './motionConfig'
import { MaskedHeading, StaggeredParagraph } from './ScrollRevealText'

gsap.registerPlugin(ScrollTrigger)

const CATEGORIES = ['All', 'Connect', 'Share', 'Organize', 'Learn', 'Grow']

function FeaturesSection({ onOpenAuth }) {
  const [selectedCategory, setSelectedCategory] = useState('All')
  const gridRef = useRef(null)

  const visibleFeatures =
    selectedCategory === 'All'
      ? FEATURES
      : FEATURES.filter((item) => item.category === selectedCategory)

  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const cards = grid.querySelectorAll('.feature-card')
      const icons = grid.querySelectorAll('.feature-icon')

      const ctx = gsap.context(() => {
        gsap.fromTo(
          cards,
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.56,
            stagger: 0.065,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: grid,
              start: 'top 84%',
              once: true,
            },
          },
        )

        gsap.fromTo(
          icons,
          { scale: 0.78, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.45,
            delay: 0.1,
            stagger: 0.065,
            ease: 'back.out(1.4)',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: grid,
              start: 'top 84%',
              once: true,
            },
          },
        )
      }, grid)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [])

  return (
    <section id="features" className="section section-anchor">
      <div className="page-container">
        <div className="features-header-bar">
          <div className="section-heading features-heading">
            <span className="section-label">BUILT FOR REAL STUDY FLOW</span>
            <MaskedHeading
              leadText="Every tool your semester needs,"
              accentText="thoughtfully connected."
            />
            <StaggeredParagraph text="From real-time study conversations and subject communities to structured paper notebooks, deadlines, and Scholar XP." />
          </div>

          <div
            className="features-filter-bar"
            role="tablist"
            aria-label="Filter Mindora features"
          >
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                className={`features-filter-pill ${
                  selectedCategory === category ? 'is-active' : ''
                }`}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div ref={gridRef} className="features-grid">
          {visibleFeatures.map((feature) => (
            <motion.article
              layout
              className="feature-card"
              key={feature.number}
              transition={{ duration: 0.28, ease: ATELIER_EASE }}
            >
              <div className="feature-card-top">
                <div className={`feature-icon tone-${feature.tone}`}>
                  <Icon name={feature.icon} size={20} />
                </div>

                <div className="feature-meta-right">
                  <span className="feature-category-tag">
                    {feature.category}
                  </span>
                  <span className="feature-number">{feature.number}</span>
                </div>
              </div>

              <h3>{feature.title}</h3>
              <p>{feature.description}</p>

              <div className="feature-card-footer">
                <span className="feature-detail-caption">{feature.detail}</span>
                <button
                  type="button"
                  className="feature-link"
                  onClick={() => onOpenAuth('register')}
                  aria-label={`Try ${feature.title} in Mindora`}
                >
                  Open <Icon name="arrow-up-right" size={14} />
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default FeaturesSection
