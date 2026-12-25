import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { TenantProvider } from './context/TenantContext'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import Branding from './pages/Branding'
import Tasks from './pages/Tasks'
import './index.css'

const TAB_ROUTES = {
  Overview: '/dashboard',
  Projects: '/projects',
  Tasks: '/tasks',
  Branding: '/branding',
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <div className="p-8 text-sm">Loading workspace session...</div>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return children
}

function WorkspaceLayout({ children, activeTab }) {
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleTabChange = (tabId) => {
    const target = TAB_ROUTES[tabId]
    if (target) navigate(target)
  }

  return (
    <div className="min-h-screen">
      <Navbar activeTab={activeTab} onTabChange={handleTabChange} onLogout={logout} />
      {children}
    </div>
  )
}

function AppProviders({ children }) {
  return (
    <TenantProvider>
      <AuthProvider>{children}</AuthProvider>
    </TenantProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProviders>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <WorkspaceLayout activeTab="Overview">
                  <Dashboard />
                </WorkspaceLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/projects"
            element={
              <ProtectedRoute>
                <WorkspaceLayout activeTab="Projects">
                  <Projects />
                </WorkspaceLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/branding"
            element={
              <ProtectedRoute>
                <WorkspaceLayout activeTab="Branding">
                  <Branding />
                </WorkspaceLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks"
            element={
              <ProtectedRoute>
                <WorkspaceLayout activeTab="Tasks">
                  <Tasks />
                </WorkspaceLayout>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AppProviders>
    </BrowserRouter>
  </React.StrictMode>,
)