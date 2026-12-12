import { motion, useReducedMotion } from 'framer-motion'
import Icon from '../ui/Icons'
import HeroKnowledgeScene from './HeroKnowledgeScene'
import { ATELIER_EASE } from './motionConfig'

function HeroSection({ onOpenAuth, isDark }) {
  const prefersReducedMotion = useReducedMotion()

  const enterProps = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, delay, ease: ATELIER_EASE },
        }

  return (
    <section id="home" className="hero-section section-anchor">
      <div className="page-container hero-grid">
        <div className="hero-content">
          <motion.div className="eyebrow" {...enterProps(0)}>
            <span className="status-dot" />
            Study Smarter, Together
          </motion.div>

          <motion.h1 className="hero-title" {...enterProps(0.06)}>
            Where focused study meets
            <span className="text-accent"> shared momentum.</span>
          </motion.h1>

          <motion.p className="hero-description" {...enterProps(0.12)}>
            Mindora unites real-time peer chats, student communities, a
            curated Resource Hub, paper notebooks, AI study guidance, and
            project calendars in one calm academic atelier.
          </motion.p>

          <motion.div className="hero-actions" {...enterProps(0.18)}>
            <button
              type="button"
              className="button button-primary button-large"
              onClick={() => onOpenAuth('register')}
            >
              Get Started <Icon name="arrow-right" size={16} />
            </button>

            <a
              href="#features"
              className="button button-outline button-large"
            >
              Explore Features
            </a>
          </motion.div>

          <motion.div className="hero-highlights" {...enterProps(0.24)}>
            <div className="hero-highlight-item">
              <Icon name="chats" size={15} />
              <span>Real-time study chats</span>
            </div>

            <div className="hero-highlight-item">
              <Icon name="notes" size={15} />
              <span>Paper notebooks & PDF export</span>
            </div>

            <div className="hero-highlight-item">
              <Icon name="trophy" size={15} />
              <span>Resource Hub & Scholar XP</span>
            </div>
          </motion.div>
        </div>

        <motion.div
          className="hero-visual"
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1, ease: ATELIER_EASE }}
        >
          <div className="visual-decoration decoration-one" />
          <div className="visual-decoration decoration-two" />
          <HeroKnowledgeScene isDark={isDark} />
        </motion.div>
      </div>

      <div className="hero-bottom page-container">
        <span>ONE CALM SPACE FOR YOUR SEMESTER</span>
        <div className="hero-bottom-divider" />
        <span>CONNECT</span>
        <span className="bottom-separator">·</span>
        <span>COLLABORATE</span>
        <span className="bottom-separator">·</span>
        <span>ORGANIZE</span>
        <span className="bottom-separator">·</span>
        <span>GROW</span>
      </div>
    </section>
  )
}

export default HeroSection
