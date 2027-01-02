import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { TenantProvider } from './context/TenantContext'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Register from './pages/Register'
import Invite from './pages/Invite'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import Branding from './pages/Branding'
import Features from './pages/Features'
import Tasks from './pages/Tasks'
import Team from './pages/Team'
import Usage from './pages/Usage'
import './index.css'

function Workspace() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <p className="p-8">Opening your workspace...</p>
  if (!isAuthenticated) return <Navigate to="/login" replace />

  return (
    <div className="min-h-screen lg:flex">
      <Navbar />
      <main className="w-full min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-[76rem]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <TenantProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/invite" element={<Invite />} />
            <Route element={<Workspace />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/tasks" element={<Tasks />} />
              <Route path="/team" element={<Team />} />
              <Route path="/branding" element={<Branding />} />
              <Route path="/features" element={<Features />} />
              <Route path="/usage" element={<Usage />} />
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </AuthProvider>
      </TenantProvider>
    </BrowserRouter>
  </React.StrictMode>,
)