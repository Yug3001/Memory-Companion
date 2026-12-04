import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../utils/api'
import { Heart, MessageCircle, Target, Bell, Plus, Sparkles, Calendar, Gift, Star } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

// ── Date Reminder Helpers ────────────────────────────────────────────────────
function getDaysUntil(monthDayStr) {
  if (!monthDayStr) return null
  // Accepts YYYY-MM-DD or MM-DD
  const parts = monthDayStr.split('-')
  let month, day
  if (parts.length === 3) { month = parseInt(parts[1]); day = parseInt(parts[2]) }
  else if (parts.length === 2) { month = parseInt(parts[0]); day = parseInt(parts[1]) }
  else return null

  const today = new Date()
  let next = new Date(today.getFullYear(), month - 1, day)
  if (next < today) next.setFullYear(today.getFullYear() + 1)
  const diff = Math.round((next - today) / (1000 * 60 * 60 * 24))
  return diff
}

function buildReminders(profiles) {
  const reminders = []
  profiles.forEach(p => {
    if (p.birth_date) {
      const days = getDaysUntil(p.birth_date)
      if (days !== null && days <= 60) {
        reminders.push({
          id: `birth-${p.id}`,
          profile: p,
          type: 'birthday',
          days,
          label: days === 0 ? `Today is ${p.name}'s birthday 🎂` : `${p.name}'s birthday`,
          icon: '🎂',
          color: 'var(--gold)',
          bg: 'var(--gold-dim)',
          border: 'rgba(245,158,11,0.3)',
        })
      }
    }
    if (p.death_date) {
      const days = getDaysUntil(p.death_date)
      if (days !== null && days <= 60) {
        reminders.push({
          id: `death-${p.id}`,
          profile: p,
          type: 'anniversary',
          days,
          label: days === 0 ? `Anniversary of ${p.name}'s passing 🕯️` : `${p.name} — anniversary of passing`,
          icon: '🕯️',
          color: 'var(--primary-light)',
          bg: 'var(--primary-dim)',
          border: 'rgba(124,58,237,0.3)',
        })
      }
    }
  })
  return reminders.sort((a, b) => a.days - b.days)
}

function DateReminderItem({ item }) {
  const urgent = item.days <= 7
  const badge = item.days === 0 ? 'Today' : item.days === 1 ? 'Tomorrow' : `${item.days} days`
  return (
    <div className="date-reminder-card" style={{ borderColor: item.border }}>
      <div className="date-icon" style={{ background: item.bg }}>
        {item.icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{item.label}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, textTransform: 'capitalize' }}>
          {item.profile.relation_type}
        </div>
      </div>
      <span className={urgent ? 'badge badge-urgent' : 'badge badge-soon'} style={{ flexShrink: 0, fontSize: 11 }}>
        {badge}
      </span>
    </div>
  )
}

// ── Profile Avatar ───────────────────────────────────────────────────────────
function ProfileAvatar({ profile, size = 48 }) {
  const initial = profile?.name?.charAt(0).toUpperCase() || '?'
  if (profile?.avatar_url) {
    return (
      <img
        src={profile.avatar_url}
        alt={profile.name}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border)' }}
      />
    )
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: 'linear-gradient(135deg, var(--primary), #6d28d9)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.4, fontWeight: 700, color: '#fff',
      fontFamily: 'Playfair Display, serif',
      flexShrink: 0,
    }}>
      {initial}
    </div>
  )
}

// ── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profiles, setProfiles] = useState([])
  const [conversations, setConversations] = useState([])
  const [reminders, setReminders] = useState([])
  const [mood, setMood] = useState([])
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateProfile, setShowCreateProfile] = useState(false)
  const [newProfile, setNewProfile] = useState({ name: '', relation_type: 'parent', about: '', birth_date: '', death_date: '' })
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    Promise.all([
      api.get('/profiles/'),
      api.get('/chat/conversations').catch(() => ({ data: [] })),
      api.get('/reminders/').catch(() => ({ data: [] })),
      api.get('/mood/').catch(() => ({ data: [] })),
      api.get('/goals/').catch(() => ({ data: [] })),
    ]).then(([p, c, r, m, g]) => {
      setProfiles(p.data)
      setConversations(c.data.slice(0, 5))
      setReminders(r.data.slice(0, 4))
      setGoals(g.data.slice(0, 4))
      const moodData = m.data.reverse().slice(-14).map((entry, i) => ({
        day: `D${i + 1}`,
        score: Math.round((entry.sentiment_score + 1) * 50)
      }))
      setMood(moodData)
    }).finally(() => setLoading(false))
  }, [])

  const handleCreateProfile = async (e) => {
    e.preventDefault()
    setCreating(true)
    try {
      const res = await api.post('/profiles/', newProfile)
      setProfiles([...profiles, res.data])
      setShowCreateProfile(false)
      setNewProfile({ name: '', relation_type: 'parent', about: '', birth_date: '', death_date: '' })
    } catch (err) {
      alert('Error creating profile: ' + (err.response?.data?.detail || err.message))
    } finally {
      setCreating(false)
    }
  }

  const dateReminders = buildReminders(profiles)

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 16 }}>
      <div className="spinner" style={{ width: 40, height: 40 }} />
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Loading your memories...</div>
    </div>
  )

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <h1>Welcome back, {user?.name?.split(' ')[0]} 💫</h1>
        <p>Your memories and loved ones are waiting for you.</p>
      </div>

      {/* Date reminders (birthday/anniversary) */}
      {dateReminders.length > 0 && (
        <div className="card" style={{ marginBottom: 28, border: '1px solid rgba(124,58,237,0.2)', background: 'rgba(22,22,37,0.6)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Calendar size={16} color="var(--primary-light)" />
            <h3 style={{ fontSize: '0.95rem', color: 'var(--primary-light)' }}>Coming Up</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {dateReminders.map(item => (
              <DateReminderItem key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      {/* Profiles */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.1rem', color: 'var(--text-soft)' }}>Your Loved Ones</h2>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreateProfile(true)}>
            <Plus size={15} /> Add Profile
          </button>
        </div>

        {profiles.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '48px 24px', background: 'rgba(22,22,37,0.6)' }}>
            <Heart size={40} color="var(--gold)" fill="rgba(245,158,11,0.2)" style={{ marginBottom: 16 }} />
            <h3 style={{ marginBottom: 8, fontFamily: 'Playfair Display' }}>Begin preserving their memory</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: 14, maxWidth: 400, margin: '0 auto 20px' }}>
              Create a profile for your loved one to start capturing their voice, stories, and wisdom.
            </p>
            <button className="btn btn-primary" onClick={() => setShowCreateProfile(true)}>
              <Plus size={16} /> Create First Profile
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {profiles.map((p, idx) => (
              <div
                key={p.id}
                className="card card-hover"
                style={{
                  cursor: 'pointer', flex: '1', minWidth: 220,
                  animation: `fadeIn 0.3s ease ${idx * 0.08}s both`,
                }}
                onClick={() => navigate('/chat', { state: { profileId: p.id } })}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <ProfileAvatar profile={p} size={52} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 15, fontFamily: 'Playfair Display, serif' }}>{p.name}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12, textTransform: 'capitalize', marginTop: 2 }}>{p.relation_type}</div>
                  </div>
                </div>

                {p.personality && (
                  <span className="badge badge-purple" style={{ fontSize: 11, marginBottom: 12 }}>
                    <Sparkles size={10} /> Personality learned
                  </span>
                )}

                {p.elevenlabs_voice_id && (
                  <span className="badge badge-green" style={{ fontSize: 11, marginBottom: 12, marginLeft: p.personality ? 6 : 0 }}>
                    🎙 Voice cloned
                  </span>
                )}

                <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={e => { e.stopPropagation(); navigate('/chat', { state: { profileId: p.id } }) }}
                  >
                    <MessageCircle size={13} /> Talk to {p.name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stats row */}
      <div className="grid-3" style={{ marginBottom: 32 }}>
        {[
          { label: 'Conversations', value: conversations.length, color: 'var(--primary-light)', path: '/chat' },
          { label: 'Active Goals', value: goals.filter(g => g.status === 'active').length, color: 'var(--gold)', path: '/goals' },
          { label: 'Reminders', value: reminders.length, color: 'var(--success)', path: '/reminders' },
        ].map((stat, i) => (
          <div
            key={stat.label}
            className="card"
            onClick={() => navigate(stat.path)}
            style={{ cursor: 'pointer', animation: `fadeIn 0.3s ease ${0.1 + i * 0.08}s both` }}
          >
            <div style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>{stat.label}</div>
            <div style={{ fontSize: 32, fontWeight: 700, color: stat.color, lineHeight: 1 }}>{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        {/* Mood chart */}
        {mood.length > 0 && (
          <div className="card">
            <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>Mood Journey</h3>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={mood}>
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                  formatter={v => [`${v}%`, 'Mood']}
                />
                <Line type="monotone" dataKey="score" stroke="var(--primary-light)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Reminders + date alerts */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: '1rem' }}>Reminders</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/reminders')}>View all</button>
          </div>
          {reminders.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No reminders. Chat to create one automatically.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {reminders.map(r => (
                <div key={r.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <Bell size={14} color="var(--gold)" style={{ marginTop: 2, flexShrink: 0 }} />
                  <span style={{ fontSize: 13 }}>{r.content}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Profile Modal */}
      {showCreateProfile && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 24 }}
          onClick={e => e.target === e.currentTarget && setShowCreateProfile(false)}
        >
          <div className="card" style={{ width: '100%', maxWidth: 500, maxHeight: '90vh', overflowY: 'auto', animation: 'slideInUp 0.3s ease forwards' }}>
            <h2 style={{ marginBottom: 6 }}>Create a Profile</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 24, lineHeight: 1.7 }}>
              Tell us about your loved one. The more you share, the more their personality comes through.
            </p>
            <form onSubmit={handleCreateProfile} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">Their Name *</label>
                <input className="input" placeholder="e.g. Dad, Grandma Rose" required
                  value={newProfile.name} onChange={e => setNewProfile({ ...newProfile, name: e.target.value })} />
              </div>
              <div>
                <label className="label">Relationship to you *</label>
                <select className="select" value={newProfile.relation_type}
                  onChange={e => setNewProfile({ ...newProfile, relation_type: e.target.value })}>
                  <option value="parent">Parent</option>
                  <option value="grandparent">Grandparent</option>
                  <option value="sibling">Sibling</option>
                  <option value="spouse">Spouse / Partner</option>
                  <option value="friend">Friend</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="grid-2">
                <div>
                  <label className="label">Date of Birth</label>
                  <input className="input" type="date" value={newProfile.birth_date}
                    onChange={e => setNewProfile({ ...newProfile, birth_date: e.target.value })} />
                </div>
                <div>
                  <label className="label">Date of Passing</label>
                  <input className="input" type="date" value={newProfile.death_date}
                    onChange={e => setNewProfile({ ...newProfile, death_date: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label">About them (optional)</label>
                <textarea className="textarea" placeholder="A few words about who they were, what they loved, what made them special..."
                  value={newProfile.about} onChange={e => setNewProfile({ ...newProfile, about: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowCreateProfile(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? <><span className="spinner" /> Creating...</> : 'Create Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
