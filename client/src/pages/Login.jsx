import { useState } from 'react'
import { getTenantSlug } from '../lib/tenant'

const input = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:outline-2 focus:outline-brand'

export default function Login() {
  const tenant = getTenantSlug()
  const [form, setForm] = useState({ email: '', password: '' })
  const [message, setMessage] = useState('')
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  function handleSubmit(e) {
    e.preventDefault()
    setMessage('Sign-in is not connected to the server yet.')
  }

  if (!tenant) {
    return <p className="p-8">Open your workspace address, for example company-a.localhost:5173</p>
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-lg border-t-4 border-brand bg-white p-8 shadow">
        <h1 className="text-2xl font-semibold text-slate-900">Sign in to {tenant}</h1>
        <label className="block text-sm">Email
          <input className={input} type="email" name="email" value={form.email} onChange={update} required />
        </label>
        <label className="block text-sm">Password
          <input className={input} type="password" name="password" value={form.password} onChange={update} required />
        </label>
        <button className="w-full rounded-md bg-brand py-2 font-medium text-white">Sign in</button>
        {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
      </form>
    </main>
  )
}
