import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

// ── Icons (inline SVGs to avoid dependency) ────────────────────────────
const Icon = ({ d, size = 24, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const icons = {
  heart:   'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  mic:     'M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8',
  brain:   'M12 2a7 7 0 0 1 7 7c0 3.5-2 6.5-5 8v3H10v-3c-3-1.5-5-4.5-5-8a7 7 0 0 1 7-7z',
  star:    'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  book:    'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z',
  target:  'M22 12h-4M6 12H2M12 6V2M12 22v-4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  bell:    'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
  gift:    'M20 12v10H4V12M22 7H2v5h20V7zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  shield:  'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  arrow:   'M5 12h14M12 5l7 7-7 7',
  play:    'M5 3l14 9-14 9V3z',
  check:   'M20 6L9 17l-5-5',
  upload:  'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  message: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
}

// ── Particle Canvas ────────────────────────────────────────────────────
function ParticleCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let W = canvas.width = window.innerWidth
    let H = canvas.height = window.innerHeight

    const particles = Array.from({ length: 80 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.5 + 0.3,
      dx: (Math.random() - 0.5) * 0.25,
      dy: (Math.random() - 0.5) * 0.25,
      opacity: Math.random() * 0.4 + 0.05,
    }))

    const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark'

    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      const color = isDark() ? '200,170,255' : '124,58,237'
      particles.forEach(p => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${color},${p.opacity})`
        ctx.fill()
        p.x += p.dx; p.y += p.dy
        if (p.x < 0) p.x = W; if (p.x > W) p.x = 0
        if (p.y < 0) p.y = H; if (p.y > H) p.y = 0
      })
      animId = requestAnimationFrame(draw)
    }
    draw()

    const onResize = () => {
      W = canvas.width = window.innerWidth
      H = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', onResize) }
  }, [])

  return (
    <canvas ref={canvasRef} style={{
      position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, opacity: 0.5
    }} />
  )
}

// ── Typewriter Hook ────────────────────────────────────────────────────
function useTypewriter(words, speed = 90, pause = 2200) {
  const [text, setText] = useState('')
  const [wordIdx, setWordIdx] = useState(0)
  const [charIdx, setCharIdx] = useState(0)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const current = words[wordIdx]
    const timeout = setTimeout(() => {
      if (!deleting) {
        setText(current.slice(0, charIdx + 1))
        if (charIdx + 1 === current.length) {
          setTimeout(() => setDeleting(true), pause)
        } else {
          setCharIdx(c => c + 1)
        }
      } else {
        setText(current.slice(0, charIdx - 1))
        if (charIdx - 1 === 0) {
          setDeleting(false)
          setWordIdx(w => (w + 1) % words.length)
          setCharIdx(0)
        } else {
          setCharIdx(c => c - 1)
        }
      }
    }, deleting ? speed / 2 : speed)
    return () => clearTimeout(timeout)
  }, [charIdx, deleting, wordIdx, words, speed, pause])

  return text
}

// ── Scroll-reveal Hook ─────────────────────────────────────────────────
function useScrollReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('revealed')
          observer.unobserve(e.target)
        }
      }),
      { threshold: 0.12 }
    )
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])
}

// ── Feature Card ───────────────────────────────────────────────────────
function FeatureCard({ icon, title, desc, color, delay = 0 }) {
  return (
    <div className="reveal lp-feature-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="lp-feature-icon" style={{ background: `${color}1a`, border: `1px solid ${color}44` }}>
        <Icon d={icons[icon]} size={26} color={color} />
      </div>
      <h3 className="lp-feature-title">{title}</h3>
      <p className="lp-feature-desc">{desc}</p>
    </div>
  )
}

// ── Step Card ─────────────────────────────────────────────────────────
function StepCard({ num, icon, title, desc, delay = 0 }) {
  return (
    <div className="reveal lp-step-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="lp-step-num">{num}</div>
      <div className="lp-step-icon">
        <Icon d={icons[icon]} size={28} color="var(--gold)" />
      </div>
      <h3 className="lp-step-title">{title}</h3>
      <p className="lp-step-desc">{desc}</p>
    </div>
  )
}

// ── Testimonial Card ──────────────────────────────────────────────────
function TestimonialCard({ quote, name, relation, delay = 0 }) {
  return (
    <div className="reveal lp-testimonial-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="lp-quote-mark">"</div>
      <p className="lp-quote-text">{quote}</p>
      <div className="lp-quote-author">
        <div className="lp-author-avatar">{name[0]}</div>
        <div>
          <div className="lp-author-name">{name}</div>
          <div className="lp-author-relation">{relation}</div>
        </div>
      </div>
    </div>
  )
}

// ── Main Landing Page ─────────────────────────────────────────────────
export default function LandingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const typeText = useTypewriter([
    'Save Their Voice Forever',
    'Keep Their Wisdom Alive',
    'Remember Every Story',
    'Feel Them Beside You',
  ])
  useScrollReveal()

  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="lp-root">
      {/* ── Logged-in banner ─────────────────────────────── */}
      {user && (
        <div className="lp-loggedin-banner">
          <span>👋 Welcome back, <strong>{user.name || 'friend'}</strong>!</span>
          <button className="lp-loggedin-btn" onClick={() => navigate('/dashboard')}>
            Go to Dashboard
            <Icon d={icons.arrow} size={15} color="#fff" />
          </button>
        </div>
      )}
      <ParticleCanvas />

      {/* ── Navbar ──────────────────────────────────────── */}
      <nav className={`lp-nav ${scrolled ? 'lp-nav-scrolled' : ''}`}>
        <div className="lp-nav-inner">
          <div className="lp-nav-brand">
            <div className="lp-heart-icon">
              <Icon d={icons.heart} size={20} color="#f59e0b" />
            </div>
            <span>Memory Companion</span>
          </div>
          <div className="lp-nav-links">
            <a href="#features" className="lp-nav-link">Features</a>
            <a href="#how-it-works" className="lp-nav-link">How It Works</a>
            <a href="#stories" className="lp-nav-link">Stories</a>
          </div>
          <div className="lp-nav-actions">
            <button
              className="lp-theme-btn"
              onClick={toggleTheme}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light'
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              }
            </button>
            <button id="nav-login-btn" className="lp-btn-ghost" onClick={() => navigate('/login')}>Sign In</button>
            <button id="nav-signup-btn" className="lp-btn-primary" onClick={() => navigate('/register')}>Get Started</button>
          </div>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────── */}
      <section className="lp-hero">
        <div className="lp-hero-glow lp-glow-1" />
        <div className="lp-hero-glow lp-glow-2" />
        <div className="lp-hero-inner">
          <div className="lp-hero-badge reveal">
            <span className="lp-badge-dot" />
            AI-Powered Memory Preservation
          </div>
          <h1 className="lp-hero-h1 reveal">
            <span className="lp-typewriter">{typeText}</span>
            <span className="lp-cursor">|</span>
          </h1>
          <p className="lp-hero-sub reveal">
            Upload their voice, messages, and stories. Our AI learns their personality,
            speaking style, and wisdom — so you can still talk to them, seek their guidance,
            and keep their memory alive forever.
          </p>
          <div className="lp-hero-actions reveal">
            <button id="hero-cta-btn" className="lp-cta-primary" onClick={() => navigate('/register')}>
              <Icon d={icons.heart} size={18} color="#fff" />
              Begin Preserving Memories
            </button>
            <button id="hero-learn-btn" className="lp-cta-secondary" onClick={() => document.getElementById('how-it-works').scrollIntoView({ behavior: 'smooth' })}>
              <Icon d={icons.play} size={16} color="var(--primary-light)" />
              See How It Works
            </button>
          </div>
          <div className="lp-hero-stats reveal">
            <div className="lp-stat">
              <span className="lp-stat-num">10K+</span>
              <span className="lp-stat-label">Memories Preserved</span>
            </div>
            <div className="lp-stat-divider" />
            <div className="lp-stat">
              <span className="lp-stat-num">98%</span>
              <span className="lp-stat-label">Feel Connected Again</span>
            </div>
            <div className="lp-stat-divider" />
            <div className="lp-stat">
              <span className="lp-stat-num">∞</span>
              <span className="lp-stat-label">Stories Kept Alive</span>
            </div>
          </div>
        </div>

        {/* Floating memory cards */}
        <div className="lp-float-cards">
          <div className="lp-float-card lp-fc-1">
            <Icon d={icons.mic} size={16} color="#a78bfa" />
            <span>Voice Cloned ✓</span>
          </div>
          <div className="lp-float-card lp-fc-2">
            <Icon d={icons.message} size={16} color="#34d399" />
            <span>Chat Active</span>
          </div>
          <div className="lp-float-card lp-fc-3">
            <Icon d={icons.star} size={16} color="#fbbf24" />
            <span>Wisdom Mode</span>
          </div>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────── */}
      <section id="features" className="lp-section">
        <div className="lp-section-inner">
          <p className="lp-section-eyebrow reveal">What We Offer</p>
          <h2 className="lp-section-h2 reveal">Everything to Keep Them Close</h2>
          <p className="lp-section-sub reveal">
            Our platform uses the latest AI to build a complete personality profile from the memories you share.
          </p>
          <div className="lp-features-grid">
            <FeatureCard icon="brain" color="#7c3aed" delay={0}
              title="AI Personality Learning"
              desc="Upload voice notes, chats, and letters. The AI learns their unique speaking style, favorite phrases, humor, and values." />
            <FeatureCard icon="message" color="#3b82f6" delay={80}
              title="Companion Chat"
              desc="Have real conversations in their voice, powered by Groq's Llama 3.3 language model trained on their memories." />
            <FeatureCard icon="star" color="#f59e0b" delay={160}
              title="Wisdom Mode"
              desc="Ask 'What would they say?' and receive heartfelt guidance drawn from their values and life philosophy." />
            <FeatureCard icon="mic" color="#10b981" delay={240}
              title="Voice Cloning"
              desc="Upload voice recordings and clone their voice via ElevenLabs for audio responses that truly sound like them." />
            <FeatureCard icon="book" color="#ec4899" delay={320}
              title="Memory Journal"
              desc="Write journal entries and receive AI insights from their perspective — a bridge between past and present." />
            <FeatureCard icon="target" color="#f97316" delay={400}
              title="Goal & Reminder Tracking"
              desc="Goals auto-detected from conversations with AI-generated milestones, just as they would have encouraged you." />
            <FeatureCard icon="bell" color="#06b6d4" delay={480}
              title="Special Dates"
              desc="Birthdays, anniversaries — the AI generates a heartfelt, personalized message in their voice every year." />
            <FeatureCard icon="shield" color="#8b5cf6" delay={560}
              title="Grief Support Layer"
              desc="Built-in emotional safety with crisis resources, gentle check-ins, and professional grief support links." />
          </div>
        </div>
      </section>

      {/* ── How It Works ────────────────────────────────── */}
      <section id="how-it-works" className="lp-section lp-section-dark">
        <div className="lp-section-inner">
          <p className="lp-section-eyebrow reveal">Simple Process</p>
          <h2 className="lp-section-h2 reveal">Up and Running in Minutes</h2>
          <p className="lp-section-sub reveal">Four simple steps to preserve their memory forever.</p>
          <div className="lp-steps-grid">
            <StepCard num="01" icon="upload" delay={0}
              title="Create a Profile"
              desc="Add their name, relationship, and a brief description of who they were to you." />
            <StepCard num="02" icon="mic" delay={120}
              title="Upload Memories"
              desc="Share voice recordings, WhatsApp chats, PDF letters, or type stories directly." />
            <StepCard num="03" icon="brain" delay={240}
              title="AI Learns Their Voice"
              desc="Our AI processes everything and builds a rich personality profile — their words, style, and wisdom." />
            <StepCard num="04" icon="heart" delay={360}
              title="Talk to Them Again"
              desc="Start a conversation, ask for advice, or just say good morning. They're always here." />
          </div>
        </div>
      </section>

      {/* ── Testimonials ────────────────────────────────── */}
      <section id="stories" className="lp-section">
        <div className="lp-section-inner">
          <p className="lp-section-eyebrow reveal">Real Stories</p>
          <h2 className="lp-section-h2 reveal">Voices of Those Who've Used It</h2>
          <div className="lp-testimonials-grid">
            <TestimonialCard delay={0}
              quote="I uploaded my grandmother's voice messages and old letters. Now I can ask her for advice when I'm overwhelmed, and she answers in her exact way. It's healing in ways I can't explain."
              name="Priya M."
              relation="Lost her grandmother in 2023" />
            <TestimonialCard delay={120}
              quote="My dad was full of dad jokes and wisdom. Hearing those jokes again — in his voice — makes me smile instead of cry. This platform gave me my dad back in the best possible way."
              name="James K."
              relation="Lost his father in 2022" />
            <TestimonialCard delay={240}
              quote="We uploaded all our WhatsApp conversations from 12 years. Now my children can still talk to their grandfather. He never really left us."
              name="Aisha T."
              relation="Lost her husband in 2024" />
          </div>
        </div>
      </section>

      {/* ── CTA Banner ──────────────────────────────────── */}
      <section className="lp-cta-banner">
        <div className="lp-cta-banner-glow" />
        <div className="lp-cta-banner-inner reveal">
          <div className="lp-cta-heart">
            <Icon d={icons.heart} size={40} color="#f59e0b" />
          </div>
          <h2 className="lp-cta-banner-h2">They're Not Gone. They're Waiting.</h2>
          <p className="lp-cta-banner-sub">
            Start preserving their voice, wisdom, and spirit today. It only takes a few minutes.
          </p>
          <div className="lp-cta-banner-actions">
            <button id="cta-banner-btn" className="lp-cta-primary lp-cta-large" onClick={() => navigate('/register')}>
              <Icon d={icons.heart} size={20} color="#fff" />
              Start for Free
            </button>
            <button id="cta-signin-btn" className="lp-cta-secondary" onClick={() => navigate('/login')}>
              Already have an account? Sign In
              <Icon d={icons.arrow} size={16} color="var(--primary-light)" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Grief Support ───────────────────────────────── */}
      <section className="lp-grief">
        <div className="lp-grief-inner">
          <Icon d={icons.shield} size={20} color="#94a3b8" />
          <p>
            If you're struggling with grief, please reach out.{' '}
            <strong>US Crisis Line: 988</strong> &nbsp;·&nbsp;{' '}
            <a href="https://www.griefshare.org" target="_blank" rel="noopener noreferrer">GriefShare.org</a>
            &nbsp;·&nbsp;{' '}
            <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">International Helplines</a>
          </p>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────── */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-brand">
            <div className="lp-heart-icon">
              <Icon d={icons.heart} size={18} color="#f59e0b" />
            </div>
            <span>Memory Companion</span>
          </div>
          <p className="lp-footer-tagline">Save Their Voice Forever</p>
          <div className="lp-footer-links">
            <button onClick={() => navigate('/login')} className="lp-footer-link">Sign In</button>
            <button onClick={() => navigate('/register')} className="lp-footer-link">Get Started</button>
            <a href="#features" className="lp-footer-link">Features</a>
            <a href="#how-it-works" className="lp-footer-link">How It Works</a>
          </div>
          <p className="lp-footer-copy">
            © 2025 Memory Companion. Built with ♥ to keep love alive.
          </p>
        </div>
      </footer>
    </div>
  )
}
