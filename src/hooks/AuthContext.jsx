import { useEffect, useMemo, useState } from 'react'
import { AuthContext } from './AuthContextValue'
import { getCurrentUser, logout as requestLogout } from '../services/auth'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true
    getCurrentUser().then((current) => {
      if (active && current) setSession({ role: current.role, user: current.user })
    }).catch((error) => {
      if (active && error.status !== 401) setAuthError(error.message)
    }).finally(() => {
      if (active) setAuthLoading(false)
    })
    return () => { active = false }
  }, [])

  const login = (role, user = {}) => {
    setSession({ role, user })
    setAuthError('')
    setAuthLoading(false)
  }
  const logout = async () => {
    let requestError
    try {
      await requestLogout()
    } catch (error) {
      requestError = error
    }
    setSession(null)
    if (requestError) throw requestError
  }

  const value = useMemo(() => ({ session, login, logout, authLoading, authError }), [session, authLoading, authError])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
