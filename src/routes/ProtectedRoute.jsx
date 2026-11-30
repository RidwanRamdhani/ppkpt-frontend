import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function ProtectedRoute({ allowedRoles, children }) {
  const { session, authLoading, authError } = useAuth()
  const location = useLocation()

  if (authLoading) return <p role="status">Memeriksa sesi...</p>
  if (authError) return <p role="alert">Sesi gagal diperiksa: {authError}</p>
  if (!session) return <Navigate to="/login" replace state={{ message: 'Sesi berakhir', from: location.pathname }} />
  if (!allowedRoles.includes(session.role)) return <Navigate to="/login" replace />
  return children
}
