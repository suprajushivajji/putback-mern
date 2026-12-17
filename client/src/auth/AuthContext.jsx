import { createContext, useContext, useMemo, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('putback_user'))
    } catch {
      return null
    }
  })

  async function login(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    localStorage.setItem('putback_token', data.data.token)
    localStorage.setItem('putback_user', JSON.stringify(data.data.user))
    setUser(data.data.user)
  }

  async function register(values) {
    const { data } = await api.post('/auth/register', values)
    localStorage.setItem('putback_token', data.data.token)
    localStorage.setItem('putback_user', JSON.stringify(data.data.user))
    setUser(data.data.user)
  }

  function logout() {
    localStorage.removeItem('putback_token')
    localStorage.removeItem('putback_user')
    setUser(null)
  }

  const value = useMemo(() => ({ user, login, register, logout }), [user])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
