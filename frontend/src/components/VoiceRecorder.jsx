import { useState, useRef, useEffect } from 'react'
import { Mic, MicOff, Send, X } from 'lucide-react'

export default function VoiceRecorder({ onSend, disabled }) {
  const [phase, setPhase] = useState('idle')   // 'idle' | 'recording' | 'preview'
  const [blob, setBlob]   = useState(null)
  const [audioUrl, setAudioUrl] = useState(null)
  const [seconds, setSeconds]   = useState(0)
  const mediaRef  = useRef(null)
  const chunksRef = useRef([])
  const timerRef  = useRef(null)

  // Live recording timer
  useEffect(() => {
    if (phase === 'recording') {
      setSeconds(0)
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [phase])

  // Cleanup blob URL
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Pick best supported MIME type
      const mimeType = ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/ogg']
        .find(m => MediaRecorder.isTypeSupported(m)) || 'audio/webm'
      const mr = new MediaRecorder(stream, { mimeType })
      chunksRef.current = []
      mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      mr.onstop = () => {
        const b = new Blob(chunksRef.current, { type: mimeType })
        setBlob(b)
        setAudioUrl(URL.createObjectURL(b))
        stream.getTracks().forEach(t => t.stop())
        setPhase('preview')
      }
      mr.start(100)   // collect chunks every 100ms
      mediaRef.current = mr
      if (audioUrl) URL.revokeObjectURL(audioUrl)
      setAudioUrl(null)
      setBlob(null)
      setPhase('recording')
    } catch (err) {
      alert('Microphone access denied. Please allow microphone access in your browser settings.')
    }
  }

  const stop = () => {
    mediaRef.current?.stop()
    // phase transitions to 'preview' inside mr.onstop
  }

  const discard = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setBlob(null)
    setAudioUrl(null)
    setPhase('idle')
  }

  const send = () => {
    if (!blob) return
    onSend(blob, seconds)   // pass (blob, durationSecs) — matches Chat.jsx sendVoice signature
    discard()
  }

  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>

      {/* ── Idle: mic button ───────────────────────────────────── */}
      {phase === 'idle' && (
        <button
          onClick={start}
          disabled={disabled}
          className="btn btn-ghost btn-sm"
          title="Record voice message"
          style={{ padding: '8px', borderRadius: '50%' }}
        >
          <Mic size={18} color="var(--text-muted)" />
        </button>
      )}

      {/* ── Recording: live timer + stop button ───────────────── */}
      {phase === 'recording' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={stop}
            className="btn btn-sm"
            style={{ background: 'var(--danger)', padding: '8px', borderRadius: '50%' }}
            title="Stop recording"
          >
            <MicOff size={18} color="#fff" />
          </button>
          <span style={{
            fontSize: 12, color: 'var(--danger)', fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: 'var(--danger)', display: 'inline-block',
              animation: 'recPulse 1s ease-in-out infinite',
            }} />
            {fmt(seconds)}
          </span>
        </div>
      )}

      {/* ── Preview: playback + duration + send/discard ───────── */}
      {phase === 'preview' && blob && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--primary-dim)', borderRadius: 10,
          padding: '6px 10px', border: '1px solid var(--border)',
        }}>
          <Mic size={14} color="var(--primary)" />
          <span style={{ fontSize: 11, color: 'var(--primary-light)', fontWeight: 600 }}>
            {fmt(seconds)}
          </span>
          <audio
            src={audioUrl}
            controls
            style={{ height: 28, maxWidth: 130, accentColor: 'var(--primary)' }}
          />
          <button onClick={send} className="btn btn-gold btn-sm" disabled={disabled} style={{ padding: '4px 10px' }}>
            <Send size={13} /> Send
          </button>
          <button onClick={discard} className="btn btn-ghost btn-sm" style={{ padding: '4px' }} title="Discard">
            <X size={13} />
          </button>
        </div>
      )}

      <style>{`
        @keyframes recPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  )
}
