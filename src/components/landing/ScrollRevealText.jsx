import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export function MaskedHeading({
  as: Tag = 'h2',
  leadText,
  accentText,
  className = '',
}) {
  const headingRef = useRef(null)

  useEffect(() => {
    const el = headingRef.current
    if (!el) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const words = el.querySelectorAll('.reveal-word-inner')
      const ctx = gsap.context(() => {
        gsap.fromTo(
          words,
          { yPercent: 110, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.68,
            stagger: 0.045,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          },
        )
      }, el)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [])

  const leadWords = leadText ? leadText.trim().split(/\s+/) : []
  const accentWords = accentText ? accentText.trim().split(/\s+/) : []

  return (
    <Tag ref={headingRef} className={`reveal-heading ${className}`.trim()}>
      {leadWords.map((word, idx) => (
        <span className="reveal-word-mask" key={`lead-${idx}-${word}`}>
          <span className="reveal-word-inner">{word}</span>
          {idx < leadWords.length - 1 || accentWords.length > 0 ? '\u00A0' : ''}
        </span>
      ))}
      {accentWords.length > 0 && (
        <span className="text-accent">
          {accentWords.map((word, idx) => (
            <span className="reveal-word-mask" key={`acc-${idx}-${word}`}>
              <span className="reveal-word-inner">{word}</span>
              {idx < accentWords.length - 1 ? '\u00A0' : ''}
            </span>
          ))}
        </span>
      )}
    </Tag>
  )
}

export function StaggeredParagraph({ text, className = '', delay = 0.08 }) {
  const paraRef = useRef(null)

  useEffect(() => {
    const el = paraRef.current
    if (!el) return

    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const chunks = el.querySelectorAll('.reveal-chunk')
      const ctx = gsap.context(() => {
        gsap.fromTo(
          chunks,
          { y: 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.45,
            delay,
            stagger: 0.018,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          },
        )
      }, el)

      return () => ctx.revert()
    })

    return () => mm.revert()
  }, [delay])

  // Group into 2-word chunks for crisp editorial cadence and fast readability
  const words = text.trim().split(/\s+/)
  const chunks = []
  for (let i = 0; i < words.length; i += 2) {
    chunks.push(words.slice(i, i + 2).join(' '))
  }

  return (
    <p ref={paraRef} className={`reveal-paragraph ${className}`.trim()}>
      {chunks.map((chunk, idx) => (
        <span className="reveal-chunk" key={`chunk-${idx}`}>
          {chunk}
          {idx < chunks.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </p>
  )
}
