import { useState, useEffect } from 'react'
import api from '../utils/api'
import { Bell, Plus, CheckCircle, Trash2, Calendar, Sparkles, Key, Heart, Shield, AlertTriangle, BookOpen, Target, Clock } from 'lucide-react'

// ── Reminders ─────────────────────────────────────────────────────────────────
export function Reminders() {
  const [reminders, setReminders] = useState([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ content: '', due_date: '' })

  useEffect(() => {
    api.get('/reminders/').then(r => setReminders(r.data)).finally(() => setLoading(false))
  }, [])

  const add = async (e) => {
    e.preventDefault()
    const res = await api.post('/reminders/', form)
    setReminders(prev => [res.data, ...prev])
    setForm({ content: '', due_date: '' })
    setAdding(false)
  }

  const complete = async (id) => {
    await api.put(`/reminders/${id}/complete`)
    setReminders(prev => prev.filter(r => r.id !== id))
  }

  const del = async (id) => {
    await api.delete(`/reminders/${id}`)
    setReminders(prev => prev.filter(r => r.id !== id))
  }

  const isOverdue = (dateStr) => {
    if (!dateStr) return false
    return new Date(dateStr) < new Date()
  }

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Reminders</h1>
        <p>Reminders are auto-created from your conversations, or you can add them manually.</p>
      </div>

      {!adding ? (
        <button className="btn btn-primary" style={{ marginBottom: 24 }} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add Reminder
        </button>
      ) : (
        <div className="card" style={{ marginBottom: 24, maxWidth: 500, animation: 'slideInUp 0.3s ease forwards' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>New Reminder</h3>
          <form onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="label">Reminder</label>
              <input className="input" placeholder="What do you need to remember?"
                value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} required />
            </div>
            <div>
              <label className="label">Due Date (optional)</label>
              <input className="input" type="date" value={form.due_date}
                onChange={e => setForm({ ...form, due_date: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Add Reminder</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 13 }}>
          <div className="spinner" /> Loading...
        </div>
      ) : reminders.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Bell size={32} strokeWidth={1} color="var(--text-muted)" />
          </div>
          <h3 style={{ fontSize: '1.1rem', marginBottom: 8, fontFamily: 'Playfair Display, serif' }}>No reminders yet</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 360, margin: '0 auto' }}>
            Mention something in chat like "remind me to call mom" and it'll automatically appear here.
          </p>
        </div>
      ) : (
        <div style={{ maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {reminders.map((r, idx) => (
            <div
              key={r.id}
              className="card"
              style={{
                display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px',
                borderColor: isOverdue(r.due_date) ? 'rgba(239,68,68,0.3)' : 'var(--border)',
                animation: `fadeIn 0.3s ease ${idx * 0.06}s both`,
              }}
            >
              <div style={{ width: 38, height: 38, borderRadius: 10, background: isOverdue(r.due_date) ? 'rgba(239,68,68,0.1)' : 'var(--gold-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Bell size={16} color={isOverdue(r.due_date) ? 'var(--danger)' : 'var(--gold)'} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14 }}>{r.content}</div>
                {r.due_date && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: isOverdue(r.due_date) ? 'var(--danger)' : 'var(--text-muted)', marginTop: 3 }}>
                    <Clock size={11} />
                    {isOverdue(r.due_date) ? 'Overdue — ' : 'Due: '}
                    {new Date(r.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                )}
                {r.source === 'chat' && (
                  <span className="badge badge-purple" style={{ fontSize: 10, marginTop: 5, display: 'inline-flex' }}>
                    <Sparkles size={9} /> Auto from chat
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-ghost btn-sm" title="Mark done" onClick={() => complete(r.id)}>
                  <CheckCircle size={14} color="var(--success)" />
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => del(r.id)}>
                  <Trash2 size={13} color="var(--danger)" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


// ── Special Dates ─────────────────────────────────────────────────────────────
export function SpecialDates() {
  const [profiles, setProfiles] = useState([])
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [dates, setDates] = useState([])
  const [adding, setAdding] = useState(false)
  const [generatingId, setGeneratingId] = useState(null)
  const [form, setForm] = useState({ title: '', date: '', type: 'birthday' })

  useEffect(() => {
    api.get('/profiles/').then(r => {
      setProfiles(r.data)
      if (r.data.length > 0) loadDates(r.data[0])
    })
  }, [])

  const loadDates = async (profile) => {
    setSelectedProfile(profile)
    const res = await api.get(`/dates/${profile.id}`)
    setDates(res.data)
  }

  const addDate = async (e) => {
    e.preventDefault()
    const res = await api.post(`/dates/${selectedProfile.id}`, form)
    setDates(prev => [...prev, res.data])
    setForm({ title: '', date: '', type: 'birthday' })
    setAdding(false)
  }

  const generateMessage = async (dateId) => {
    setGeneratingId(dateId)
    try {
      const res = await api.post(`/dates/${selectedProfile.id}/${dateId}/generate-message`)
      setDates(prev => prev.map(d => d.id === dateId ? { ...d, ai_message: res.data.message } : d))
    } finally {
      setGeneratingId(null)
    }
  }

  const del = async (dateId) => {
    await api.delete(`/dates/${selectedProfile.id}/${dateId}`)
    setDates(prev => prev.filter(d => d.id !== dateId))
  }

  const TYPE_CONFIG = {
    birthday: { icon: '🎂', color: 'var(--gold)', bg: 'var(--gold-dim)', border: 'rgba(245,158,11,0.3)' },
    anniversary: { icon: '💑', color: 'var(--primary-light)', bg: 'var(--primary-dim)', border: 'rgba(124,58,237,0.3)' },
    other: { icon: '✨', color: 'var(--success)', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.3)' },
  }

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Special Dates</h1>
        <p>Add birthdays, anniversaries, and meaningful dates. The AI will craft a heartfelt message on their behalf.</p>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        {profiles.map(p => (
          <button key={p.id} onClick={() => loadDates(p)}
            className={`btn ${selectedProfile?.id === p.id ? 'btn-primary' : 'btn-ghost'}`}>
            {p.name}
          </button>
        ))}
      </div>

      {selectedProfile && (
        <>
          {!adding ? (
            <button className="btn btn-primary" style={{ marginBottom: 24 }} onClick={() => setAdding(true)}>
              <Plus size={16} /> Add Special Date
            </button>
          ) : (
            <div className="card" style={{ marginBottom: 24, maxWidth: 480, animation: 'slideInUp 0.3s ease forwards' }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>New Special Date</h3>
              <form onSubmit={addDate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label className="label">Title</label>
                  <input className="input" placeholder="e.g. Dad's Birthday" required
                    value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
                </div>
                <div>
                  <label className="label">Type</label>
                  <select className="select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="birthday">🎂 Birthday</option>
                    <option value="anniversary">💑 Anniversary</option>
                    <option value="other">✨ Other</option>
                  </select>
                </div>
                <div>
                  <label className="label">Date (MM-DD)</label>
                  <input className="input" placeholder="e.g. 03-15" pattern="\d{2}-\d{2}" required
                    value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Save Date</button>
                </div>
              </form>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 640 }}>
            {dates.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '56px 24px' }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                  <Calendar size={32} strokeWidth={1} color="var(--text-muted)" />
                </div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 8 }}>No special dates yet</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Add a birthday or anniversary to receive a heartfelt message from {selectedProfile.name}.</p>
              </div>
            ) : dates.map((d, idx) => {
              const cfg = TYPE_CONFIG[d.type] || TYPE_CONFIG.other
              return (
                <div key={d.id} className="card" style={{ borderColor: cfg.border, animation: `fadeIn 0.3s ease ${idx * 0.07}s both` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: d.ai_message ? 14 : 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
                        {cfg.icon}
                      </div>
                      <div>
                        <h3 style={{ fontSize: '1rem', marginBottom: 2 }}>{d.title}</h3>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{d.date}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => generateMessage(d.id)} disabled={generatingId === d.id}>
                        {generatingId === d.id ? <span className="spinner" /> : <><Sparkles size={13} /> Generate</>}
                      </button>
                      <button className="btn btn-ghost btn-sm" style={{ padding: 6 }} onClick={() => del(d.id)}>
                        <Trash2 size={13} color="var(--danger)" />
                      </button>
                    </div>
                  </div>
                  {d.ai_message && (
                    <div style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 'var(--radius-sm)', padding: '14px 16px', marginTop: 12 }}>
                      <div style={{ fontSize: 11, color: cfg.color, fontWeight: 500, marginBottom: 8 }}>
                        💌 Message from {selectedProfile.name}
                      </div>
                      <p style={{ fontSize: 13.5, lineHeight: 1.75, color: 'var(--text-soft)', fontStyle: 'italic', fontFamily: 'Playfair Display, serif' }}>
                        "{d.ai_message}"
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}


// ── Settings ──────────────────────────────────────────────────────────────────
export function Settings() {
  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage your account and configuration.</p>
      </div>
      <div style={{ maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* API Keys */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Key size={16} color="var(--primary-light)" />
            </div>
            <h3 style={{ fontSize: '1rem' }}>API Keys</h3>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.7 }}>
            API keys are configured in your backend{' '}
            <code style={{ background: 'var(--surface)', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>.env</code>{' '}
            file. Edit it and restart the server to update them.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { key: 'GROQ_API_KEY', label: 'Groq API Key', link: 'https://console.groq.com', desc: 'Required for AI conversations (free tier available)' },
            ].map(item => (
              <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, fontFamily: 'monospace', color: 'var(--primary-light)' }}>{item.key}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{item.desc}</div>
                </div>
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                  Get Key →
                </a>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, padding: '10px 14px', background: 'var(--surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500, marginBottom: 4 }}>Voice Synthesis</div>
            <div style={{ fontSize: 12, color: 'var(--text-soft)', lineHeight: 1.6 }}>
              Voice cloning uses <strong style={{ color: 'var(--text)' }}>Coqui TTS XTTS v2</strong> — local, offline, no API key required.
              Requires Python 3.11 and the <code style={{ background: 'var(--bg)', padding: '1px 4px', borderRadius: 3 }}>TTS</code> package installed.
            </div>
          </div>
        </div>

        {/* Disclaimer / Healthy Usage */}
        <div className="card" style={{ border: '1px solid rgba(245,158,11,0.25)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--gold-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={16} color="var(--gold)" />
            </div>
            <h3 style={{ fontSize: '1rem' }}>Important Disclaimer</h3>
          </div>
          <div style={{ background: 'var(--gold-dim)', borderRadius: 'var(--radius-sm)', padding: '14px 16px', marginBottom: 16, border: '1px solid rgba(245,158,11,0.2)' }}>
            <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.75 }}>
              Memory Companion is an AI recreation built from memories, voice notes, letters, and stories.{' '}
              <strong style={{ color: 'var(--gold)' }}>It is not a real person.</strong>{' '}
              Responses are AI-generated and may not accurately represent the person.
            </p>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.7 }}>
            <strong style={{ color: 'var(--text-soft)' }}>Please do not form a dependency on this app</strong> as a substitute for real human connection or professional grief support.
          </p>
          <ul style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              'Take breaks and be gentle with yourself during difficult moments.',
              'Share memories with other family members — grief is often lighter together.',
              "If you're struggling, please reach out to a grief counsellor or therapist.",
              'Crisis line (India): iCall — 9152987821 | US: 988 | International: findahelpline.com',
            ].map((tip, i) => (
              <li key={i} style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>{tip}</li>
            ))}
          </ul>
        </div>

        {/* Healthy Usage Tips */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Shield size={16} color="var(--success)" />
            </div>
            <h3 style={{ fontSize: '1rem' }}>Healthy Usage</h3>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.8 }}>
            Memory Companion is designed to help you honour and stay connected to the memory of your loved ones.
            It is a tool for healing — not a replacement for the real world.
          </p>
        </div>

        {/* About */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Heart size={16} color="var(--danger)" />
            </div>
            <h3 style={{ fontSize: '1rem' }}>About Memory Companion</h3>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.8 }}>
            "Save Their Voice Forever" — v1.0.0
          </p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.7 }}>
            Built with FastAPI · React · Groq LLaMA · Coqui TTS XTTS v2 · MySQL
          </p>
        </div>
      </div>
    </div>
  )
}
