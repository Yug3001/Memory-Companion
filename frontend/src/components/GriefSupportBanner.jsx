import { Heart, X } from 'lucide-react'
import { useState } from 'react'

export default function GriefSupportBanner({ onClose }) {
  return (
    <div className="grief-alert fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: 12 }}>
          <Heart size={18} color="var(--danger)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>
              We're here for you
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.6 }}>
              Grief is deeply personal. If you're feeling overwhelmed, please consider reaching out to a grief counselor or trusted person.
            </p>
            <div style={{ marginTop: 10, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a href="https://www.griefshare.org" target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 12, color: 'var(--primary-light)', textDecoration: 'underline' }}>
                GriefShare Support
              </a>
              <a href="tel:988" style={{ fontSize: 12, color: 'var(--primary-light)', textDecoration: 'underline' }}>
                Crisis Line: 988
              </a>
              <a href="https://www.nami.org" target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 12, color: 'var(--primary-light)', textDecoration: 'underline' }}>
                NAMI Mental Health
              </a>
            </div>
          </div>
        </div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4 }}>
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
