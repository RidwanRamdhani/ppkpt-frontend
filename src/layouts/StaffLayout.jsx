import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { ROLES } from '../constants/roles'

export default function StaffLayout() {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const satgas = session?.role === ROLES.SATGAS
  const admin = session?.role === ROLES.ADMIN

  const items = admin
    ? [['/admin/kasus', 'Penugasan Kasus'], ['/admin/audit-logs', 'Log Audit']]
    : satgas
      ? [['/satgas/dashboard', 'Dashboard'], ['/satgas/kasus', 'Daftar Kasus'], ['/satgas/input-manual', 'Input Manual']]
      : [['/pejabat/kasus', 'Daftar Kasus'], ['/pejabat/riwayat', 'Riwayat Keputusan'], ['/pejabat/dashboard', 'Dashboard']]

  const signOut = async () => {
    try {
      await logout()
      navigate('/login')
    } catch (error) {
      navigate('/login', { state: { message: `Sesi lokal diakhiri, tetapi server gagal mencatat keluar: ${error.message}` } })
    }
  }

  return (
    <div className="staff-layout" style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '220px 1fr' }}>
      <aside className="staff-sidebar" style={{ background: 'white', borderRight: '1px solid var(--border)', padding: '28px 16px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ color: 'var(--accent)', fontWeight: 800, marginBottom: 32 }}>{admin ? 'Administrator' : satgas ? 'Satgas PPKPT' : 'Pejabat'}</div>
        <nav className="staff-nav" style={{ display: 'grid', gap: 6 }}>
          {items.map(([path, label]) => <NavLink key={path} to={path} style={({ isActive }) => ({ textDecoration: 'none', color: 'var(--text)', background: isActive ? '#fee2e2' : 'transparent', borderRadius: 8, padding: '12px 14px', fontWeight: isActive ? 700 : 500 })}>{label}</NavLink>)}
        </nav>
        <button type="button" className="btn btn-outline sidebar-logout" onClick={signOut}>Keluar</button>
      </aside>
      <main className="staff-content" style={{ padding: '32px 24px', minWidth: 0 }}><Outlet /></main>
    </div>
  )
}
