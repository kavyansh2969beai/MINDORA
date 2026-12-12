import { useEffect, useState } from 'react'
import Icon from '../ui/Icons'

function LandingNavbar({ isDark, onToggleTheme, onOpenAuth }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 14)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <nav className="navbar page-container" aria-label="Primary navigation">
        <a
          href="#home"
          className="brand"
          aria-label="Mindora home"
          onClick={closeMenu}
        >
          <span className="brand-mark">M</span>
          <span className="brand-name">
            mindora<span>.</span>
          </span>
        </a>

        <div className="nav-mobile-controls">
          <button
            type="button"
            className="landing-theme-toggle"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={17} />
          </button>

          <button
            type="button"
            className="mobile-menu-button"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={19} />
          </button>
        </div>

        <div className={`nav-content ${menuOpen ? 'nav-open' : ''}`}>
          <div className="nav-links">
            <a href="#overview" onClick={closeMenu}>
              Overview
            </a>
            <a href="#features" onClick={closeMenu}>
              Features
            </a>
            <a href="#how-it-works" onClick={closeMenu}>
              How it works
            </a>
            <a href="#collaboration" onClick={closeMenu}>
              Collaboration
            </a>
          </div>

          <div className="nav-actions">
            <button
              type="button"
              className="landing-theme-toggle desktop-only"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              <Icon name={isDark ? 'sun' : 'moon'} size={17} />
            </button>

            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                closeMenu()
                onOpenAuth('login')
              }}
            >
              Log in
            </button>

            <button
              type="button"
              className="button button-primary nav-cta"
              onClick={() => {
                closeMenu()
                onOpenAuth('register')
              }}
            >
              Get started <Icon name="arrow-right" size={15} />
            </button>
          </div>
        </div>
      </nav>
    </header>
  )
}

export default LandingNavbar
