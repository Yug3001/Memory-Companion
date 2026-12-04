import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import VoiceRecorder from '../components/VoiceRecorder'
import GriefSupportBanner from '../components/GriefSupportBanner'
import { Send, Plus, MessageCircle, Volume2, Brain, X, ShieldAlert, Mic } from 'lucide-react'

// Resolve /uploads/... URLs to the backend origin so <audio> can load them
const BACKEND = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace('/api', '')
  : 'http://localhost:8000'

function resolveAudioUrl(url) {
  if (!url) return null
  if (url.startsWith('blob:') || url.startsWith('http')) return url
  return BACKEND + url
}

// ── Animated Avatar ──────────────────────────────────────────────────────────
function Avatar({ profile, size = 44, speaking = false }) {
  const initial = profile?.name?.charAt(0).toUpperCase() || '?'
  const fontSize = size > 40 ? size * 0.4 : size * 0.45

  return (
    <div
      className={`avatar-wrapper ${speaking ? 'avatar-speaking' : ''}`}
      style={{ width: size, height: size }}
    >
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt={profile.name} className="avatar-img" />
      ) : (
        <div className="avatar-initial" style={{ fontSize }}>
          {initial}
        </div>
      )}
      <div className="avatar-ring" />
    </div>
  )
}

// ── Voice Bars ────────────────────────────────────────────────────────────────
function VoiceBars() {
  return (
    <div className="voice-bars">
      {[1, 2, 3, 4, 5].map(i => (
        <div key={i} className="voice-bar" style={{ height: `${Math.random() * 14 + 4}px` }} />
      ))}
    </div>
  )
}

// ── Disclaimer Banner ─────────────────────────────────────────────────────────
function DisclaimerBanner({ onDismiss }) {
  return (
    <div className="disclaimer-banner" role="alert">
      <ShieldAlert size={16} color="var(--primary-light)" style={{ flexShrink: 0, marginTop: 1 }} />
      <p>
        <strong>Reminder:</strong> Memory Companion is an AI recreation built from uploaded memories.
        It is not a real person. Please do not use this as a substitute for real human connection
        or professional grief support. If you're struggling, please reach out to a counsellor.
      </p>
      <button className="disclaimer-close" onClick={onDismiss} aria-label="Dismiss">
        <X size={15} />
      </button>
    </div>
  )
}

// ── Animated waveform bars for voice bubbles ─────────────────────────────────
function WaveBars({ color = 'rgba(255,255,255,0.7)', playing = false }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 20 }}>
      {[0.6,1,0.8,1.2,0.7,1.1,0.9,0.6,1,0.8].map((h, i) => (
        <div key={i} style={{
          width: 3, borderRadius: 2,
          height: `${h * 10}px`,
          background: color,
          opacity: playing ? 1 : 0.55,
          animation: playing ? `waveBar 0.8s ${i * 0.08}s ease-in-out infinite alternate` : 'none',
          transformOrigin: 'bottom',
        }} />
      ))}
    </div>
  )
}

// ── Message Bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg, profile, onAudioPlay, onAudioEnd }) {
  const isUser = msg.role === 'user'
  const audioRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)

  const resolvedAudio = resolveAudioUrl(msg.audio_url)

  // Detect if this is a voice message (user sent audio) vs AI voice response
  const isVoiceMsg   = isUser && resolvedAudio
  const isVoiceReply = !isUser && resolvedAudio

  const handlePlay  = () => { setIsPlaying(true);  onAudioPlay && onAudioPlay() }
  const handleEnd   = () => { setIsPlaying(false); onAudioEnd  && onAudioEnd() }
  const handlePause = () => { setIsPlaying(false); onAudioEnd  && onAudioEnd() }

  const timeStr = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  // ── User voice note bubble ───────────────────────────────────────────────
  if (isVoiceMsg) {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <div style={{ maxWidth: '55%' }}>
          <div style={{
            background: 'linear-gradient(135deg, var(--primary), #6d28d9)',
            borderRadius: '18px 18px 4px 18px',
            padding: '10px 14px',
            boxShadow: '0 2px 14px rgba(124,58,237,0.3)',
          }}>
            {/* Header row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: 'rgba(255,255,255,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Mic size={13} color="#fff" />
              </div>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.85)', fontWeight: 500 }}>Voice message</span>
            </div>
            {/* Waveform */}
            <div style={{ marginBottom: 8 }}>
              <WaveBars color="rgba(255,255,255,0.8)" playing={isPlaying} />
            </div>
            {/* Audio player */}
            <audio
              ref={audioRef}
              controls
              src={resolvedAudio}
              onPlay={handlePlay}
              onEnded={handleEnd}
              onPause={handlePause}
              style={{ width: '100%', height: 28, accentColor: '#fff' }}
            />
            {/* Transcription (faint) */}
            {msg.content && !msg.content.startsWith('🎤') && (
              <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(255,255,255,0.65)', fontStyle: 'italic', lineHeight: 1.4 }}>
                "{msg.content}"
              </div>
            )}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, textAlign: 'right' }}>{timeStr}</div>
        </div>
      </div>
    )
  }

  // ── AI voice response bubble ─────────────────────────────────────────────
  if (isVoiceReply) {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 16, alignItems: 'flex-end', gap: 10 }}>
        <Avatar profile={profile} size={32} />
        <div style={{ maxWidth: '60%' }}>
          <div style={{
            background: 'var(--card)',
            border: '1px solid rgba(124,58,237,0.25)',
            borderRadius: '18px 18px 18px 4px',
            padding: '10px 14px',
            boxShadow: '0 2px 12px rgba(0,0,0,0.15)',
          }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Volume2 size={13} color="var(--primary)" />
              <span style={{ fontSize: 11, color: 'var(--primary-light)', fontWeight: 500 }}>Voice response</span>
            </div>
            {/* Waveform */}
            <div style={{ marginBottom: 8 }}>
              <WaveBars color="var(--primary-light)" playing={isPlaying} />
            </div>
            {/* Audio player */}
            <audio
              ref={audioRef}
              controls
              src={resolvedAudio}
              onPlay={handlePlay}
              onEnded={handleEnd}
              onPause={handlePause}
              style={{ width: '100%', height: 28, accentColor: 'var(--primary)' }}
            />
            {/* Text of what was said */}
            {msg.content && (
              <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text)', lineHeight: 1.55 }}>
                {msg.content}
              </div>
            )}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{timeStr}</div>
        </div>
      </div>
    )
  }

  // ── Regular text bubble ──────────────────────────────────────────────────
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 16, alignItems: 'flex-end', gap: 10,
      }}
    >
      {!isUser && <Avatar profile={profile} size={32} />}
      <div style={{ maxWidth: '68%' }}>
        <div style={{
          background: isUser
            ? 'linear-gradient(135deg, var(--primary), #6d28d9)'
            : 'var(--card)',
          border: `1px solid ${isUser ? 'transparent' : 'var(--border)'}`,
          borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
          padding: '10px 14px',
          fontSize: 14, lineHeight: 1.65,
          color: isUser ? '#fff' : 'var(--text)',
          boxShadow: isUser ? '0 2px 12px rgba(124,58,237,0.25)' : 'var(--shadow)',
          display: 'inline-block',   // shrink to content width
          maxWidth: '100%',
          wordBreak: 'break-word',
        }}>
          {msg.content}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, textAlign: isUser ? 'right' : 'left' }}>
          {timeStr}
        </div>
      </div>
    </div>
  )
}

// ── Typing Indicator ──────────────────────────────────────────────────────────
function TypingIndicator({ profile }) {
  return (
    <div className="msg-ai" style={{ display: 'flex', gap: 10, marginBottom: 16, alignItems: 'flex-end' }}>
      <Avatar profile={profile} size={32} />
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '18px 18px 18px 4px', padding: '14px 18px' }}>
        <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              width: 7, height: 7, borderRadius: '50%',
              background: 'var(--primary-light)',
              animation: `typingDot 1.2s ${i * 0.2}s ease-in-out infinite`,
            }} />
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Main Chat Component ───────────────────────────────────────────────────────
export default function Chat() {
  const { user } = useAuth()
  const location = useLocation()
  const [profiles, setProfiles] = useState([])
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [conversations, setConversations] = useState([])
  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [wisdomMode, setWisdomMode] = useState(false)
  const [showGrief, setShowGrief] = useState(false)
  const [notification, setNotification] = useState(null)
  const [voiceWarning, setVoiceWarning] = useState(null)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [showDisclaimer, setShowDisclaimer] = useState(false)
  const bottomRef = useRef(null)

  // Show disclaimer once per session
  useEffect(() => {
    const dismissed = localStorage.getItem('mc_disclaimer_dismissed')
    if (!dismissed) setShowDisclaimer(true)
  }, [])

  const dismissDisclaimer = () => {
    localStorage.setItem('mc_disclaimer_dismissed', '1')
    setShowDisclaimer(false)
  }

  useEffect(() => {
    api.get('/profiles/').then(r => {
      setProfiles(r.data)
      const preselect = location.state?.profileId
      if (preselect) {
        const found = r.data.find(p => p.id === preselect)
        if (found) setSelectedProfile(found)
      }
    })
    api.get('/chat/conversations').then(r => setConversations(r.data))
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const loadConversation = async (conv) => {
    setActiveConv(conv)
    setWisdomMode(conv.wisdom_mode)
    const profile = profiles.find(p => p.id === conv.legacy_profile_id)
    setSelectedProfile(profile)
    const res = await api.get(`/chat/conversations/${conv.id}/messages`)
    setMessages(res.data)
  }

  const startNewConversation = async () => {
    if (!selectedProfile) return
    const res = await api.post('/chat/conversations', {
      legacy_profile_id: selectedProfile.id,
      title: `Conversation with ${selectedProfile.name}`,
      wisdom_mode: wisdomMode,
    })
    const conv = res.data
    setActiveConv(conv)
    setConversations(prev => [conv, ...prev])
    setMessages([])
  }

  const toggleWisdomMode = async () => {
    const next = !wisdomMode
    setWisdomMode(next)
    if (activeConv) {
      await api.put(`/chat/conversations/${activeConv.id}/wisdom-mode`, { wisdom_mode: next })
    }
  }

  const sendMessage = async () => {
    if (!input.trim() || !activeConv || sending) return
    const text = input.trim()
    setInput('')
    setSending(true)
    const tempId = `tmp-${Date.now()}`
    // Show user message immediately
    setMessages(prev => [...prev, { id: tempId, role: 'user', content: text, created_at: new Date() }])
    try {
      const res = await api.post(`/chat/conversations/${activeConv.id}/message`, { content: text })
      // Keep user message (replace temp id with permanent one), add AI reply
      setMessages(prev => [
        ...prev.filter(m => m.id !== tempId),
        { id: `u-${Date.now()}`, role: 'user', content: text, created_at: new Date() },
        res.data.message,
      ])
      if (res.data.grief_alert) setShowGrief(true)
      if (res.data.extracted_goal) showNotif(`🎯 Goal saved: "${res.data.extracted_goal}"`)
      if (res.data.extracted_reminder) showNotif(`🔔 Reminder saved: "${res.data.extracted_reminder}"`)
      if (res.data.voice_warning) setVoiceWarning(res.data.voice_warning)
    } catch (err) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      showNotif('Failed to send message. Check your GROQ_API_KEY.', true)
    } finally {
      setSending(false)
    }
  }

  const sendVoice = async (blob, durationSecs = 0) => {
    if (!activeConv) { showNotif('Start a conversation first.', true); return }
    setSending(true)

    const mins = Math.floor(durationSecs / 60)
    const secs = durationSecs % 60
    const durationLabel = durationSecs > 0 ? ` (${mins}:${String(secs).padStart(2, '0')})` : ''

    // Create a local blob URL so the user sees their voice bubble IMMEDIATELY
    const blobUrl = URL.createObjectURL(blob)
    const tempId = `voice-${Date.now()}`
    setMessages(prev => [...prev, {
      id: tempId,
      role: 'user',
      content: `🎤 Voice message${durationLabel}`,
      audio_url: blobUrl,      // ← plays locally while uploading
      created_at: new Date(),
    }])

    const mime = blob.type || 'audio/webm'
    const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'mp4' : 'webm'
    const form = new FormData()
    form.append('file', blob, `voice.${ext}`)

    try {
      const res = await api.post(
        `/chat/conversations/${activeConv.id}/voice-message`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300000 }
      )
      const transcribed = res.data.transcription || '🎤 Voice message'

      // Build user message — prefer server version (has DB id + server audio_url)
      // but fall back to blob URL so audio keeps working
      const serverUser = res.data.user_message
      const userMsg = serverUser
        ? { ...serverUser, audio_url: serverUser.audio_url || blobUrl }
        : { id: `u-${Date.now()}`, role: 'user', content: `🎤 ${transcribed}${durationLabel}`, audio_url: blobUrl, created_at: new Date() }

      // Replace temp with real user msg + AI reply (with voice note)
      setMessages(prev => [
        ...prev.filter(m => m.id !== tempId),
        userMsg,
        res.data.message,   // AI message — has audio_url if voice cloning worked
      ])

      if (res.data.grief_alert) setShowGrief(true)
      if (res.data.voice_warning) setVoiceWarning(res.data.voice_warning)
    } catch (err) {
      // On error keep the blob-based bubble so user can still hear what they sent
      setMessages(prev => prev.map(m =>
        m.id === tempId
          ? { ...m, content: `🎤 Voice message${durationLabel} (send failed)` }
          : m
      ))
      const detail = err.response?.data?.detail
        || (err.code === 'ECONNABORTED' ? 'Request timed out — audio may be too long.' : null)
        || 'Voice message failed. Ensure faster-whisper is running and ffmpeg is installed.'
      showNotif(detail, true)
    } finally {
      setSending(false)
    }
  }

  const showNotif = (msg, isError = false) => {
    setNotification({ msg, isError })
    setTimeout(() => setNotification(null), 4000)
  }

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 64px)', gap: 0 }}>

      {/* Left: Conversations sidebar */}
      <div style={{ width: 260, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', flexShrink: 0, background: 'var(--surface)' }}>
        <div style={{ padding: '20px 16px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '1rem', marginBottom: 12 }}>Conversations</h2>
          <select className="select" style={{ marginBottom: 10, fontSize: 13 }}
            value={selectedProfile?.id || ''}
            onChange={e => {
              const p = profiles.find(x => x.id === parseInt(e.target.value))
              setSelectedProfile(p)
              setActiveConv(null)
              setMessages([])
            }}>
            <option value="">Select a loved one</option>
            {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button
            className="btn btn-primary btn-sm"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={startNewConversation}
            disabled={!selectedProfile}
          >
            <Plus size={14} /> New Conversation
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          {conversations
            .filter(c => !selectedProfile || c.legacy_profile_id === selectedProfile?.id)
            .map(conv => (
              <div key={conv.id}
                onClick={() => loadConversation(conv)}
                style={{
                  padding: '10px 16px', cursor: 'pointer', fontSize: 13,
                  background: activeConv?.id === conv.id ? 'var(--primary-dim)' : 'transparent',
                  borderLeft: activeConv?.id === conv.id ? '3px solid var(--primary)' : '3px solid transparent',
                  color: activeConv?.id === conv.id ? 'var(--primary-light)' : 'var(--text-soft)',
                  display: 'flex', alignItems: 'center', gap: 8,
                  transition: 'all 0.15s ease',
                }}>
                <MessageCircle size={13} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{conv.title}</span>
                {conv.wisdom_mode && <Brain size={11} color="var(--gold)" />}
              </div>
            ))}
        </div>
      </div>

      {/* Right: Chat area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>

        {/* Chat Header with animated avatar */}
        {activeConv && selectedProfile && (
          <div style={{
            padding: '14px 24px', borderBottom: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'var(--surface)', backdropFilter: 'blur(12px)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar profile={selectedProfile} size={48} speaking={isSpeaking} />
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, fontFamily: 'Playfair Display, serif' }}>{selectedProfile.name}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{selectedProfile.relation_type}</div>
                  {isSpeaking && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--success)', animation: 'typingDot 1s ease-in-out infinite' }} />
                      <span style={{ fontSize: 10, color: 'var(--success)', letterSpacing: 0.3 }}>speaking</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={toggleWisdomMode}
              className={`btn btn-sm ${wisdomMode ? 'btn-gold' : 'btn-ghost'}`}
              title="Wisdom Mode: Ask what they would say"
            >
              <Brain size={14} />
              {wisdomMode ? 'Wisdom ON' : 'Wisdom Mode'}
            </button>
          </div>
        )}

        {/* Messages area */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>

          {/* Disclaimer */}
          {showDisclaimer && <DisclaimerBanner onDismiss={dismissDisclaimer} />}

          {showGrief && <GriefSupportBanner onClose={() => setShowGrief(false)} />}

          {/* Voice-not-uploaded warning — amber, dismissible */}
          {voiceWarning && (
            <div style={{
              background: 'rgba(245,158,11,0.1)',
              border: '1px solid rgba(245,158,11,0.35)',
              borderRadius: 10, padding: '10px 16px', marginBottom: 14,
              fontSize: 13, color: '#d97706',
              display: 'flex', alignItems: 'flex-start', gap: 10,
              animation: 'slideInUp 0.3s ease forwards',
            }}>
              <span style={{ flex: 1 }}>{voiceWarning}</span>
              <button
                onClick={() => setVoiceWarning(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#d97706', opacity: 0.7, padding: 0 }}
                title="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {notification && (
            <div style={{
              background: notification.isError ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
              border: `1px solid ${notification.isError ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
              borderRadius: 8, padding: '8px 14px', marginBottom: 12,
              fontSize: 13, color: notification.isError ? 'var(--danger)' : 'var(--success)',
              animation: 'slideInUp 0.3s ease forwards',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{ flex: 1 }}>{notification.msg}</span>
              <button onClick={() => setNotification(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.6 }}>
                <X size={13} />
              </button>
            </div>
          )}

          {/* Empty state */}
          {!activeConv && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, color: 'var(--text-muted)' }}>
              <div style={{
                width: 80, height: 80, borderRadius: '50%',
                background: 'var(--primary-dim)', border: '1px solid rgba(124,58,237,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <MessageCircle size={36} color="var(--primary-light)" strokeWidth={1.2} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-soft)', marginBottom: 6, fontFamily: 'Playfair Display, serif' }}>Start a conversation</div>
                <div style={{ fontSize: 13 }}>Select a loved one and click "New Conversation"</div>
              </div>
            </div>
          )}

          {messages.map(msg => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              profile={selectedProfile}
              onAudioPlay={() => setIsSpeaking(true)}
              onAudioEnd={() => setIsSpeaking(false)}
            />
          ))}

          {sending && <TypingIndicator profile={selectedProfile} />}
          <div ref={bottomRef} />
        </div>

        {/* Input area */}
        {activeConv && (
          <div style={{
            padding: '14px 20px', borderTop: '1px solid var(--border)',
            display: 'flex', gap: 10, alignItems: 'flex-end',
            background: 'var(--surface)', backdropFilter: 'blur(12px)',
          }}>
            <VoiceRecorder onSend={sendVoice} disabled={sending} />
            <textarea
              className="textarea"
              style={{ minHeight: 44, maxHeight: 120, resize: 'none', flex: 1, borderRadius: 12 }}
              placeholder={wisdomMode
                ? `Ask what ${selectedProfile?.name} would say...`
                : `Message ${selectedProfile?.name}...`}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
            />
            <button
              className="btn btn-primary"
              onClick={sendMessage}
              disabled={!input.trim() || sending}
              style={{ padding: '10px 16px', borderRadius: 12 }}
            >
              <Send size={16} />
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes typingDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-5px); opacity: 1; }
        }
        @keyframes waveBar {
          0%   { transform: scaleY(0.4); }
          100% { transform: scaleY(1.4); }
        }
      `}</style>
    </div>
  )
}
