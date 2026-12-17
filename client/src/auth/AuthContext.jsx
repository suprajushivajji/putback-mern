import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (!localStorage.getItem('putback_token')) return null
    try {
      return JSON.parse(localStorage.getItem('putback_user'))
    } catch {
      return null
    }
  })

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    localStorage.setItem('putback_token', data.data.token)
    localStorage.setItem('putback_user', JSON.stringify(data.data.user))
    setUser(data.data.user)
  }, [])

  const register = useCallback(async (values) => {
    const { data } = await api.post('/auth/register', values)
    localStorage.setItem('putback_token', data.data.token)
    localStorage.setItem('putback_user', JSON.stringify(data.data.user))
    setUser(data.data.user)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('putback_token')
    localStorage.removeItem('putback_user')
    setUser(null)
  }, [])

  useEffect(() => {
    function onUnauthorized() {
      localStorage.removeItem('putback_token')
      localStorage.removeItem('putback_user')
      setUser(null)
    }
    window.addEventListener('putback:unauthorized', onUnauthorized)
    return () => window.removeEventListener('putback:unauthorized', onUnauthorized)
  }, [])

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
