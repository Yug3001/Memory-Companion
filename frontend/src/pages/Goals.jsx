import { useState, useEffect } from 'react'
import api from '../utils/api'
import { Target, Plus, CheckCircle, Circle, Trash2, ChevronDown, ChevronUp, Sparkles } from 'lucide-react'

function GoalCard({ goal, onDelete, onToggleMilestone, onStatusChange, idx }) {
  const [expanded, setExpanded] = useState(true)
  const done = goal.milestones.filter(m => m.completed).length
  const total = goal.milestones.length
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  const STATUS = {
    active: { color: 'var(--primary-light)', bg: 'var(--primary-dim)', label: 'Active' },
    completed: { color: 'var(--success)', bg: 'rgba(16,185,129,0.12)', label: 'Completed' },
    abandoned: { color: 'var(--text-muted)', bg: 'var(--surface)', label: 'Abandoned' },
  }
  const s = STATUS[goal.status] || STATUS.active

  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        opacity: goal.status === 'abandoned' ? 0.55 : 1,
        borderColor: goal.status === 'active' ? 'rgba(124,58,237,0.2)' : 'var(--border)',
        animation: `fadeIn 0.3s ease ${idx * 0.07}s both`,
        transition: 'border-color 0.2s, opacity 0.2s',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Target size={14} color={s.color} />
            </div>
            <h3 style={{ fontSize: '1rem', textDecoration: goal.status === 'abandoned' ? 'line-through' : 'none', color: goal.status === 'completed' ? 'var(--success)' : 'var(--text)' }}>
              {goal.title}
            </h3>
          </div>
          {goal.description && (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 38, lineHeight: 1.6 }}>{goal.description}</p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0, marginLeft: 12 }}>
          {goal.source === 'chat' && (
            <span className="badge badge-purple" style={{ fontSize: 10 }}>
              <Sparkles size={9} /> Auto
            </span>
          )}
          <select
            value={goal.status}
            onChange={e => onStatusChange(goal.id, e.target.value)}
            style={{ background: s.bg, border: `1px solid ${s.color}40`, color: s.color, borderRadius: 6, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}
          >
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="abandoned">Abandoned</option>
          </select>
          <button className="btn btn-ghost btn-sm" style={{ padding: 6 }} onClick={() => onDelete(goal.id)}>
            <Trash2 size={13} color="var(--danger)" />
          </button>
        </div>
      </div>

      {total > 0 && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{done}/{total} milestones</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: pct === 100 ? 'var(--success)' : 'var(--primary-light)' }}>{pct}%</span>
          </div>
          <div style={{ background: 'var(--surface)', borderRadius: 4, height: 5, marginBottom: 12, overflow: 'hidden' }}>
            <div style={{
              background: pct === 100 ? 'var(--success)' : 'linear-gradient(90deg, var(--primary), var(--primary-light))',
              height: '100%', borderRadius: 4,
              width: `${pct}%`, transition: 'width 0.5s cubic-bezier(0.16, 1, 0.3, 1)'
            }} />
          </div>

          <button
            onClick={() => setExpanded(!expanded)}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginBottom: expanded ? 10 : 0, transition: 'color 0.2s' }}
            onMouseEnter={e => e.target.style.color = 'var(--text)'}
            onMouseLeave={e => e.target.style.color = 'var(--text-muted)'}
          >
            {expanded ? <><ChevronUp size={13} /> Hide milestones</> : <><ChevronDown size={13} /> Show milestones</>}
          </button>

          {expanded && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {goal.milestones.map(ms => (
                <div
                  key={ms.id}
                  onClick={() => onToggleMilestone(goal.id, ms.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
                    padding: '7px 10px', borderRadius: 8, transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--surface)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  {ms.completed
                    ? <CheckCircle size={15} color="var(--success)" />
                    : <Circle size={15} color="var(--text-muted)" />}
                  <span style={{ fontSize: 13, color: ms.completed ? 'var(--text-muted)' : 'var(--text-soft)', textDecoration: ms.completed ? 'line-through' : 'none', transition: 'all 0.2s' }}>
                    {ms.title}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function Goals() {
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title: '', description: '' })

  useEffect(() => {
    api.get('/goals/').then(r => setGoals(r.data)).finally(() => setLoading(false))
  }, [])

  const addGoal = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.post('/goals/', { title: form.title, description: form.description })
      setGoals(prev => [res.data, ...prev])
      setForm({ title: '', description: '' })
      setAdding(false)
    } finally {
      setSaving(false)
    }
  }

  const deleteGoal = async (id) => {
    if (!confirm('Delete this goal?')) return
    await api.delete(`/goals/${id}`)
    setGoals(prev => prev.filter(g => g.id !== id))
  }

  const toggleMilestone = async (goalId, msId) => {
    await api.put(`/goals/${goalId}/milestones/${msId}/toggle`)
    setGoals(prev => prev.map(g => g.id !== goalId ? g : {
      ...g,
      milestones: g.milestones.map(m => m.id !== msId ? m : { ...m, completed: !m.completed })
    }))
  }

  const updateStatus = async (goalId, status) => {
    await api.put(`/goals/${goalId}/status`, { status })
    setGoals(prev => prev.map(g => g.id !== goalId ? g : { ...g, status }))
  }

  const active = goals.filter(g => g.status === 'active')
  const completed = goals.filter(g => g.status === 'completed')

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Goals</h1>
        <p>Goals are automatically detected from your conversations, or you can add them manually.</p>
      </div>

      {!adding ? (
        <button className="btn btn-primary" style={{ marginBottom: 24 }} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add Goal
        </button>
      ) : (
        <div className="card" style={{ marginBottom: 24, maxWidth: 560, animation: 'slideInUp 0.3s ease forwards' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>New Goal</h3>
          <form onSubmit={addGoal} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="label">Goal</label>
              <input className="input" placeholder="e.g. Learn to cook traditional recipes"
                value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
            </div>
            <div>
              <label className="label">Description (optional)</label>
              <input className="input" placeholder="A bit more detail..."
                value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={11} color="var(--primary-light)" /> AI will automatically generate milestones for your goal.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <><span className="spinner" /> Generating milestones...</> : 'Add Goal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 13 }}>
          <div className="spinner" /> Loading goals...
        </div>
      ) : (
        <>
          {active.length === 0 && completed.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '56px 24px' }}>
              <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Target size={32} strokeWidth={1} color="var(--text-muted)" />
              </div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 8 }}>No goals yet</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 360, margin: '0 auto' }}>
                Add one manually, or mention a goal in your chat — the AI will detect and save it automatically.
              </p>
            </div>
          )}

          {active.length > 0 && (
            <div style={{ maxWidth: 720 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: 600, marginBottom: 12 }}>
                Active Goals ({active.length})
              </div>
              {active.map((g, i) => (
                <GoalCard key={g.id} goal={g} idx={i} onDelete={deleteGoal} onToggleMilestone={toggleMilestone} onStatusChange={updateStatus} />
              ))}
            </div>
          )}

          {completed.length > 0 && (
            <div style={{ maxWidth: 720, marginTop: 28 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: 600, marginBottom: 12 }}>
                Completed ({completed.length})
              </div>
              {completed.map((g, i) => (
                <GoalCard key={g.id} goal={g} idx={i} onDelete={deleteGoal} onToggleMilestone={toggleMilestone} onStatusChange={updateStatus} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
