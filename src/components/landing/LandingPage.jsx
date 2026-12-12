import { MotionConfig } from 'framer-motion'
import LandingNavbar from './LandingNavbar'
import HeroSection from './HeroSection'
import StudyMarquee from './StudyMarquee'
import PlatformOverview from './PlatformOverview'
import FeaturesSection from './FeaturesSection'
import HowItWorksSection from './HowItWorksSection'
import CollaborationShowcase from './CollaborationShowcase'
import FinalCtaSection from './FinalCtaSection'
import LandingFooter from './LandingFooter'
import './LandingPage.css'

function LandingPage({ isDark, onToggleTheme, onOpenAuth }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="mindora-app">
        <LandingNavbar
          isDark={isDark}
          onToggleTheme={onToggleTheme}
          onOpenAuth={onOpenAuth}
        />

        <main>
          <HeroSection onOpenAuth={onOpenAuth} isDark={isDark} />
          <StudyMarquee />
          <PlatformOverview onOpenAuth={onOpenAuth} />
          <FeaturesSection onOpenAuth={onOpenAuth} />
          <HowItWorksSection />
          <CollaborationShowcase onOpenAuth={onOpenAuth} />
          <FinalCtaSection onOpenAuth={onOpenAuth} />
        </main>

        <LandingFooter onOpenAuth={onOpenAuth} />
      </div>
    </MotionConfig>
  )
}

export default LandingPage
