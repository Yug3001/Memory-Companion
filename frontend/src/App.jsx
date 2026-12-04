import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import ProtectedRoute from './components/ProtectedRoute'
import Sidebar from './components/Sidebar'
import { Login, Register } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Chat from './pages/Chat'
import Memories from './pages/Memories'
import Journal from './pages/Journal'
import Goals from './pages/Goals'
import { Reminders, SpecialDates, Settings } from './pages/OtherPages'
import LandingPage from './pages/LandingPage'

function AppLayout({ children }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const location = useLocation()

  // Close sidebar on route change on mobile
  useEffect(() => {
    setIsSidebarOpen(false)
  }, [location.pathname])

  return (
    <div className="app-layout">
      {/* Mobile header for sidebar toggle */}
      <div className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: 'Playfair Display', fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>
            Memory
          </span>
        </div>
        <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)}>
          <Menu size={24} />
        </button>
      </div>

      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      
      <main className="main-content">{children}</main>
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Landing page — always accessible at root, even when logged in */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected app routes */}
            <Route path="/dashboard" element={
              <ProtectedRoute><AppLayout><Dashboard /></AppLayout></ProtectedRoute>
            } />
            <Route path="/chat" element={
              <ProtectedRoute><AppLayout><Chat /></AppLayout></ProtectedRoute>
            } />
            <Route path="/memories" element={
              <ProtectedRoute><AppLayout><Memories /></AppLayout></ProtectedRoute>
            } />
            <Route path="/journal" element={
              <ProtectedRoute><AppLayout><Journal /></AppLayout></ProtectedRoute>
            } />
            <Route path="/goals" element={
              <ProtectedRoute><AppLayout><Goals /></AppLayout></ProtectedRoute>
            } />
            <Route path="/reminders" element={
              <ProtectedRoute><AppLayout><Reminders /></AppLayout></ProtectedRoute>
            } />
            <Route path="/dates" element={
              <ProtectedRoute><AppLayout><SpecialDates /></AppLayout></ProtectedRoute>
            } />
            <Route path="/settings" element={
              <ProtectedRoute><AppLayout><Settings /></AppLayout></ProtectedRoute>
            } />
            {/* Catch-all: redirect unknown paths to landing page */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
