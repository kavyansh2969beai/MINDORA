import { useEffect, useRef } from 'react'
import gsap from 'gsap'

const MARQUEE_PHRASES = [
  { text: 'STUDY SMARTER', outlined: false },
  { text: 'LEARN TOGETHER', outlined: true },
  { text: 'SHARE KNOWLEDGE', outlined: false },
  { text: 'BUILD CONNECTIONS', outlined: true },
  { text: 'GROW TOGETHER', outlined: false },
  { text: 'COLLABORATE BETTER', outlined: true },
]

function MarqueeSequence({ prefix }) {
  return (
    <div className="marquee-group" aria-hidden={prefix === 'dup'}>
      {MARQUEE_PHRASES.map((item) => (
        <span className="marquee-item" key={`${prefix}-${item.text}`}>
          <span
            className={`marquee-phrase ${
              item.outlined ? 'is-outlined' : 'is-solid'
            }`}
          >
            {item.text}
          </span>
          <span className="marquee-separator" aria-hidden="true">
            ✦
          </span>
        </span>
      ))}
    </div>
  )
}

function StudyMarquee() {
  const trackRef = useRef(null)
  const tweenRef = useRef(null)

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const mm = gsap.matchMedia()

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      tweenRef.current = gsap.to(track, {
        xPercent: -50,
        duration: 32,
        ease: 'none',
        repeat: -1,
      })

      return () => {
        tweenRef.current?.kill()
        tweenRef.current = null
      }
    })

    return () => {
      mm.revert()
    }
  }, [])

  const handleMouseEnter = () => {
    if (!tweenRef.current) return
    gsap.to(tweenRef.current, {
      timeScale: 0.3,
      duration: 0.45,
      ease: 'power2.out',
    })
  }

  const handleMouseLeave = () => {
    if (!tweenRef.current) return
    gsap.to(tweenRef.current, {
      timeScale: 1,
      duration: 0.55,
      ease: 'power2.out',
    })
  }

  return (
    <section
      className="study-marquee-section"
      aria-label="Mindora principles"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="study-marquee-viewport">
        <div className="study-marquee-track" ref={trackRef}>
          <MarqueeSequence prefix="primary" />
          <MarqueeSequence prefix="dup" />
        </div>
      </div>
    </section>
  )
}

export default StudyMarquee
