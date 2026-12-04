import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import {
  Home, MessageCircle, Upload, BookOpen, Target,
  Bell, Calendar, Settings, LogOut, Heart, X, Sun, Moon
} from 'lucide-react'

const navItems = [
  { to: '/dashboard', icon: Home, label: 'Dashboard' },
  { to: '/chat', icon: MessageCircle, label: 'Chat' },
  { to: '/memories', icon: Upload, label: 'Memories' },
  { to: '/journal', icon: BookOpen, label: 'Journal' },
  { to: '/goals', icon: Target, label: 'Goals' },
  { to: '/reminders', icon: Bell, label: 'Reminders' },
  { to: '/dates', icon: Calendar, label: 'Special Dates' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}
      
      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        {/* Mobile close button */}
        <button className="sidebar-close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        {/* Logo */}
        <div className="sidebar-logo">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Heart size={22} color="var(--gold)" fill="var(--gold)" />
            <div>
              <div style={{ fontFamily: 'Playfair Display', fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>
                Memory
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -2 }}>
                Save Their Voice Forever
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="sidebar-user">
          {/* Theme Toggle */}
          <button className="theme-toggle-btn" onClick={toggleTheme} title="Toggle theme">
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>

          <div style={{ padding: '8px 12px', marginBottom: 4 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{user?.name}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{user?.email}</div>
          </div>
          <button onClick={handleLogout} className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'flex-start' }}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
    </>
  )
}
