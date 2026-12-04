import { useState, useEffect } from 'react'
import api from '../utils/api'
import { BookOpen, Plus, Sparkles, Trash2 } from 'lucide-react'

function EntryCard({ entry, onDelete, idx }) {
  const [expanded, setExpanded] = useState(false)

  const sentimentScore = entry.sentiment_score || 0
  const sentimentColor = sentimentScore > 0.2 ? 'var(--success)' : sentimentScore < -0.2 ? 'var(--danger)' : 'var(--gold)'
  const sentimentLabel = sentimentScore > 0.2 ? 'Positive' : sentimentScore < -0.2 ? 'Heavy' : 'Reflective'
  const sentimentEmoji = sentimentScore > 0.2 ? '🌤' : sentimentScore < -0.2 ? '🌧' : '🌥'

  const preview = entry.content.slice(0, 200)
  const hasMore = entry.content.length > 200

  return (
    <div
      className="card"
      style={{
        marginBottom: 16,
        borderColor: 'var(--border)',
        transition: 'border-color 0.2s',
        animation: `fadeIn 0.3s ease ${idx * 0.07}s both`,
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(124,58,237,0.3)'}
      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontSize: '1.05rem', marginBottom: 6 }}>{entry.title}</h3>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {new Date(entry.created_at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
            <span className="badge" style={{ fontSize: 11, background: `${sentimentColor}18`, color: sentimentColor, border: `1px solid ${sentimentColor}30` }}>
              {sentimentEmoji} {sentimentLabel}
            </span>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" style={{ padding: 6, flexShrink: 0 }} onClick={() => onDelete(entry.id)}>
          <Trash2 size={13} color="var(--danger)" />
        </button>
      </div>

      <p style={{ fontSize: 14, color: 'var(--text-soft)', lineHeight: 1.75, marginBottom: entry.ai_insight ? 14 : 0 }}>
        {expanded ? entry.content : preview}
        {hasMore && (
          <>
            {!expanded && '...'}
            <button
              onClick={() => setExpanded(!expanded)}
              style={{ background: 'none', border: 'none', color: 'var(--primary-light)', cursor: 'pointer', fontSize: 13, marginLeft: 6, padding: 0 }}
            >
              {expanded ? 'show less' : 'read more'}
            </button>
          </>
        )}
      </p>

      {entry.ai_insight && (
        <div style={{ background: 'var(--primary-dim)', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 'var(--radius-sm)', padding: '14px 16px', marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <Sparkles size={13} color="var(--primary-light)" />
            <span style={{ fontSize: 12, color: 'var(--primary-light)', fontWeight: 500 }}>Their perspective</span>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-soft)', fontStyle: 'italic', lineHeight: 1.75, fontFamily: 'Playfair Display, serif' }}>
            "{entry.ai_insight}"
          </p>
        </div>
      )}
    </div>
  )
}

export default function Journal() {
  const [entries, setEntries] = useState([])
  const [profiles, setProfiles] = useState([])
  const [writing, setWriting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title: '', content: '', legacy_profile_id: '' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/journal/'),
      api.get('/profiles/'),
    ]).then(([j, p]) => {
      setEntries(j.data)
      setProfiles(p.data)
    }).finally(() => setLoading(false))
  }, [])

  const saveEntry = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.post('/journal/', {
        title: form.title,
        content: form.content,
        legacy_profile_id: form.legacy_profile_id ? parseInt(form.legacy_profile_id) : null,
      })
      setEntries(prev => [res.data, ...prev])
      setForm({ title: '', content: '', legacy_profile_id: '' })
      setWriting(false)
    } finally {
      setSaving(false)
    }
  }

  const deleteEntry = async (id) => {
    if (!confirm('Delete this journal entry?')) return
    await api.delete(`/journal/${id}`)
    setEntries(prev => prev.filter(e => e.id !== id))
  }

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Journal</h1>
        <p>A safe space to reflect. The AI can respond with the perspective of your loved one.</p>
      </div>

      <div style={{ maxWidth: 720 }}>
        {!writing ? (
          <button className="btn btn-primary" style={{ marginBottom: 24 }} onClick={() => setWriting(true)}>
            <Plus size={16} /> New Entry
          </button>
        ) : (
          <div className="card" style={{ marginBottom: 24, animation: 'slideInUp 0.3s ease forwards' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>New Journal Entry</h3>
            <form onSubmit={saveEntry} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="label">Title</label>
                <input className="input" placeholder="What's on your mind today?"
                  value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div>
                <label className="label">Entry</label>
                <textarea
                  className="textarea"
                  style={{ minHeight: 200, lineHeight: 1.8 }}
                  placeholder="Write freely. Your thoughts are safe here..."
                  value={form.content}
                  onChange={e => setForm({ ...form, content: e.target.value })}
                  required
                />
              </div>
              {profiles.length > 0 && (
                <div>
                  <label className="label">
                    <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} color="var(--primary-light)" />
                    Get their perspective (optional)
                  </label>
                  <select className="select" value={form.legacy_profile_id}
                    onChange={e => setForm({ ...form, legacy_profile_id: e.target.value })}>
                    <option value="">No AI perspective</option>
                    {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              )}
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setWriting(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving
                    ? <><span className="spinner" /> Saving &amp; analyzing...</>
                    : <><BookOpen size={15} /> Save Entry</>}
                </button>
              </div>
            </form>
          </div>
        )}

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 13 }}>
            <div className="spinner" /> Loading journal...
          </div>
        ) : entries.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '56px 24px' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <BookOpen size={32} strokeWidth={1} color="var(--text-muted)" />
            </div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: 8 }}>Your journal is empty</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 340, margin: '0 auto' }}>
              Write your first entry. This is a safe, private space for your thoughts and memories.
            </p>
          </div>
        ) : (
          entries.map((entry, idx) => (
            <EntryCard key={entry.id} entry={entry} onDelete={deleteEntry} idx={idx} />
          ))
        )}
      </div>
    </div>
  )
}
