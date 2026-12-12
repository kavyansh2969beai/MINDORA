function LandingFooter({ onOpenAuth }) {
  return (
    <footer id="contact" className="site-footer section-anchor">
      <div className="page-container">
        <div className="footer-main">
          <div className="footer-brand-column">
            <a href="#home" className="brand">
              <span className="brand-mark">M</span>
              <span className="brand-name">
                mindora<span>.</span>
              </span>
            </a>

            <p>
              A warm collaborative study atelier where students connect,
              share knowledge, manage projects, and grow together.
            </p>
          </div>

          <div className="footer-column">
            <h3>Explore</h3>
            <a href="#overview">Overview</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#collaboration">Collaboration</a>
          </div>

          <div className="footer-column">
            <h3>Workspace</h3>
            <button type="button" onClick={() => onOpenAuth('login')}>
              Chats & Communities
            </button>
            <button type="button" onClick={() => onOpenAuth('login')}>
              Resource Hub & XP
            </button>
            <button type="button" onClick={() => onOpenAuth('login')}>
              Smart Notes & Calendar
            </button>
            <button type="button" onClick={() => onOpenAuth('login')}>
              AI Study Assistant
            </button>
          </div>

          <div className="footer-column">
            <h3>Get started</h3>
            <button type="button" onClick={() => onOpenAuth('register')}>
              Create an account
            </button>
            <button type="button" onClick={() => onOpenAuth('login')}>
              Log in
            </button>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Mindora. All rights reserved.</p>
          <p>Study Smarter, Together.</p>
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
