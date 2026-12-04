import { useState, useEffect, useRef } from 'react'
import api from '../utils/api'
import { Upload, Mic, FileText, MessageSquare, Image, Trash2, Sparkles, CheckCircle, Clock, X } from 'lucide-react'

const TYPE_ICONS = {
  voice: { icon: Mic, color: 'var(--primary-light)', label: 'Voice Recording' },
  text: { icon: FileText, color: 'var(--gold)', label: 'Letter / Story' },
  chat: { icon: MessageSquare, color: 'var(--success)', label: 'Chat Export' },
  pdf: { icon: FileText, color: 'var(--info)', label: 'PDF Document' },
  image: { icon: Image, color: 'var(--text-muted)', label: 'Photo / Image' },
}

export default function Memories() {
  const [profiles, setProfiles] = useState([])
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [memories, setMemories] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState([])
  const [textInput, setTextInput] = useState('')
  const [textType, setTextType] = useState('text')
  const [addingText, setAddingText] = useState(false)
  const [cloningVoice, setCloningVoice] = useState(false)
  const [personality, setPersonality] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [notification, setNotification] = useState(null)
  const fileRef = useRef()

  useEffect(() => {
    api.get('/profiles/').then(r => {
      setProfiles(r.data)
      if (r.data.length > 0) selectProfile(r.data[0])
    })
  }, [])

  const selectProfile = async (profile) => {
    setSelectedProfile(profile)
    setPersonality(profile.personality)
    setLoading(true)
    try {
      const res = await api.get(`/memories/${profile.id}`)
      setMemories(res.data)
    } finally {
      setLoading(false)
    }
  }

  const showNotif = (msg, isError = false) => {
    setNotification({ msg, isError })
    setTimeout(() => setNotification(null), 4000)
  }

  const handleFileUpload = async (files) => {
    if (!selectedProfile || !files?.length) return
    setUploading(true)
    const fileArray = Array.from(files)
    setUploadProgress(fileArray.map(f => ({ name: f.name, done: false })))

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i]
      const form = new FormData()
      form.append('file', file)
      try {
        const res = await api.post(`/memories/${selectedProfile.id}/upload`, form, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        setMemories(prev => [res.data, ...prev])
        setUploadProgress(prev => prev.map((p, idx) => idx === i ? { ...p, done: true } : p))
      } catch {
        showNotif(`Failed to upload ${file.name}`, true)
      }
    }
    setUploading(false)
    setUploadProgress([])

    // Refresh personality
    setTimeout(async () => {
      const res = await api.get(`/profiles/${selectedProfile.id}`)
      setPersonality(res.data.personality)
    }, 3000)
  }

  const handleTextSubmit = async (e) => {
    e.preventDefault()
    if (!textInput.trim() || !selectedProfile) return
    setAddingText(true)
    try {
      const res = await api.post(`/memories/${selectedProfile.id}/text`, {
        content: textInput.trim(),
        type: textType,
      })
      setMemories(prev => [res.data, ...prev])
      setTextInput('')
      showNotif('Memory added and AI is learning from it!')
    } finally {
      setAddingText(false)
    }
  }

  const deleteMemory = async (id) => {
    if (!confirm('Remove this memory?')) return
    await api.delete(`/memories/${selectedProfile.id}/${id}`)
    setMemories(prev => prev.filter(m => m.id !== id))
  }

  const cloneVoice = async () => {
    setCloningVoice(true)
    try {
      await api.post(`/memories/${selectedProfile.id}/clone-voice`)
      showNotif('✨ Voice reference set! Audio responses are now enabled in chat.')
      // Refresh profile data
      const res = await api.get(`/profiles/${selectedProfile.id}`)
      setSelectedProfile(res.data)
    } catch (e) {
      showNotif(e.response?.data?.detail || 'Voice cloning failed', true)
    } finally {
      setCloningVoice(false)
    }
  }

  const voiceMemories = memories.filter(m => m.type === 'voice')

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1>Memories</h1>
        <p>Upload their voice, letters, chats, and stories. The AI learns from everything you share.</p>
      </div>

      {notification && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: notification.isError ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
          border: `1px solid ${notification.isError ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
          borderRadius: 8, padding: '10px 16px', marginBottom: 20,
          fontSize: 13, color: notification.isError ? 'var(--danger)' : 'var(--success)',
          animation: 'slideInUp 0.3s ease forwards',
        }}>
          <span style={{ flex: 1 }}>{notification.msg}</span>
          <button onClick={() => setNotification(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.7 }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Profile selector */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {profiles.map(p => (
            <button key={p.id}
              onClick={() => selectProfile(p)}
              className={`btn ${selectedProfile?.id === p.id ? 'btn-primary' : 'btn-ghost'}`}>
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {selectedProfile && (
        <div className="grid-2">
          {/* Left: Upload area */}
          <div>
            {/* Drag & Drop Upload */}
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>Upload Files</h3>
              <div
                className={`drop-zone ${dragOver ? 'drag-over' : ''}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); handleFileUpload(e.dataTransfer.files) }}
              >
                {uploading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                    <div className="spinner" style={{ width: 36, height: 36 }} />
                    <div style={{ fontSize: 13, color: 'var(--text-soft)', fontWeight: 500 }}>Processing files...</div>
                    {uploadProgress.map((p, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                        {p.done
                          ? <CheckCircle size={13} color="var(--success)" />
                          : <div className="spinner" style={{ width: 13, height: 13 }} />}
                        <span style={{ color: p.done ? 'var(--success)' : 'var(--text-muted)' }}>{p.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <Upload size={36} color={dragOver ? 'var(--primary-light)' : 'var(--text-muted)'} style={{ marginBottom: 14, transition: 'color 0.2s' }} />
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6, color: dragOver ? 'var(--primary-light)' : 'var(--text-soft)' }}>
                      {dragOver ? 'Drop to upload' : 'Drag & drop or click to upload'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                      Voice recordings · PDF letters · WhatsApp exports · Text files
                    </div>
                    <div style={{ marginTop: 12, display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                      {['mp3', 'wav', 'm4a', 'ogg', 'webm', 'pdf', 'txt', 'jpg'].map(ext => (
                        <span key={ext} className="badge badge-purple" style={{ fontSize: 10 }}>.{ext}</span>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <input ref={fileRef} type="file" multiple hidden
                accept=".mp3,.wav,.m4a,.ogg,.webm,.aac,.txt,.pdf,.jpg,.jpeg,.png"
                onChange={e => handleFileUpload(e.target.files)} />
            </div>

            {/* Text input */}
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>Add Written Memory</h3>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
                Type out a story, paste a letter, or add WhatsApp messages manually.
              </p>
              <form onSubmit={handleTextSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <select className="select" value={textType} onChange={e => setTextType(e.target.value)}>
                  <option value="text">Letter / Story / Notes</option>
                  <option value="chat">Chat Messages</option>
                </select>
                <textarea className="textarea" style={{ minHeight: 140 }}
                  placeholder={textType === 'chat'
                    ? 'Paste WhatsApp messages or any chat conversations here...'
                    : 'Type a story, letter, or anything they wrote or said...'}
                  value={textInput}
                  onChange={e => setTextInput(e.target.value)} />
                <button type="submit" className="btn btn-primary" disabled={!textInput.trim() || addingText}>
                  {addingText ? <><span className="spinner" /> Saving...</> : 'Add Memory'}
                </button>
              </form>
            </div>

            {/* Voice cloning section */}
            {voiceMemories.length >= 1 && !selectedProfile.elevenlabs_voice_id && (
              <div className="card glow-gold" style={{ background: 'var(--gold-dim)', border: '1px solid rgba(245,158,11,0.35)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(245,158,11,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Mic size={18} color="var(--gold)" />
                  </div>
                  <h3 style={{ fontSize: '1rem', color: 'var(--gold)' }}>Clone Their Voice</h3>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-soft)', marginBottom: 14, lineHeight: 1.65 }}>
                  You've uploaded <strong>{voiceMemories.length}</strong> voice recording{voiceMemories.length > 1 ? 's' : ''}.
                  Ready to set {selectedProfile.name}'s voice for audio responses in chat.
                </p>
                <button className="btn btn-gold btn-sm" onClick={cloneVoice} disabled={cloningVoice}>
                  {cloningVoice
                    ? <><span className="spinner" /> Processing voice...</>
                    : <><Sparkles size={14} /> Enable Voice Responses</>}
                </button>
              </div>
            )}

            {selectedProfile.elevenlabs_voice_id && (
              <div className="card" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.3)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircle size={18} color="var(--success)" />
                  </div>
                  <div>
                    <div style={{ fontSize: 13, color: 'var(--success)', fontWeight: 600 }}>Voice Active</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Audio responses are enabled in chat</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Personality + Memory list */}
          <div>
            {personality && (
              <div className="card glow-purple" style={{ marginBottom: 20, background: 'var(--primary-dim)', border: '1px solid rgba(124,58,237,0.3)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <Sparkles size={16} color="var(--primary-light)" />
                  <h3 style={{ fontSize: '1rem', color: 'var(--primary-light)' }}>Personality Learned</h3>
                </div>
                {personality.speaking_style && (
                  <div style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid rgba(124,58,237,0.2)' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Speaking Style</div>
                    <div style={{ fontSize: 13, color: 'var(--text-soft)' }}>{personality.speaking_style}</div>
                  </div>
                )}
                {personality.favorite_phrases?.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Favorite Phrases</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {personality.favorite_phrases.map((p, i) => (
                        <span key={i} className="badge badge-purple">"{p}"</span>
                      ))}
                    </div>
                  </div>
                )}
                {personality.values?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Core Values</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {personality.values.map((v, i) => (
                        <span key={i} className="badge badge-gold">{v}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Memory list */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', marginBottom: 16 }}>
                Uploaded Memories
                <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif', fontWeight: 400 }}>
                  ({memories.length})
                </span>
              </h3>
              {loading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 13 }}>
                  <div className="spinner" /> Loading memories...
                </div>
              ) : memories.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '32px 0' }}>
                  <Upload size={32} strokeWidth={1} color="var(--text-muted)" style={{ marginBottom: 10 }} />
                  <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No memories yet. Start uploading above.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {memories.map((m, idx) => {
                    const typeInfo = TYPE_ICONS[m.type] || TYPE_ICONS.text
                    const Icon = typeInfo.icon
                    return (
                      <div
                        key={m.id}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 12,
                          padding: '10px 12px',
                          background: 'var(--surface)',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border)',
                          transition: 'border-color 0.2s',
                          animation: `fadeIn 0.3s ease ${idx * 0.04}s both`,
                        }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(124,58,237,0.3)'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                      >
                        <div style={{ width: 34, height: 34, borderRadius: 8, background: `${typeInfo.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Icon size={15} color={typeInfo.color} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {m.original_filename || typeInfo.label}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                            {typeInfo.label} · {new Date(m.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {m.processed
                            ? <CheckCircle size={14} color="var(--success)" title="Processed" />
                            : <Clock size={14} color="var(--text-muted)" title="Processing..." />}
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ padding: 6 }}
                            onClick={() => deleteMemory(m.id)}
                          >
                            <Trash2 size={13} color="var(--danger)" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {profiles.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <Upload size={40} strokeWidth={1} color="var(--text-muted)" style={{ marginBottom: 12 }} />
          <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>No profiles found.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Create a profile from the Dashboard first.</p>
        </div>
      )}
    </div>
  )
}
