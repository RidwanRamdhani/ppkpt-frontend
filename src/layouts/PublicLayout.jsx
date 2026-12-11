import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import ppkptLogo from '../assets/PPKPT 2.png'

const navLinkClass = ({ isActive }) => `public-nav-link${isActive ? ' is-active' : ''}`
const currentYear = new Date().getFullYear()

export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  const closeMenu = () => setOpen(false)

  return (
    <div className="app-shell">
      <header className="public-header">
        <div className="public-header-inner">
          <Link to="/" className="public-brand" onClick={closeMenu}>
            <img src={ppkptLogo} alt="" className="public-brand-logo" />
            <span>
              <span className="brand-accent">Satgas PPKPT</span>{' '}
              <span className="public-brand-sub">Telkom University</span>
            </span>
          </Link>

          <button
            type="button"
            className="public-menu-toggle"
            aria-expanded={open}
            aria-controls="public-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span>Menu</span>
          </button>

          <nav
            id="public-nav"
            className={`public-nav${open ? ' is-open' : ''}`}
            aria-label="Navigasi utama"
          >
            <NavLink to="/" end className={navLinkClass} onClick={closeMenu}>Beranda</NavLink>
            <NavLink to="/cara-melapor" className={navLinkClass} onClick={closeMenu}>Cara Melapor</NavLink>
            <NavLink to="/cek-status" className={navLinkClass} onClick={closeMenu}>Cek Status</NavLink>
            <NavLink to="/login" className={navLinkClass} onClick={closeMenu}>Masuk Petugas</NavLink>
            <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }} onClick={closeMenu}>
              Buat Laporan
            </Link>
          </nav>
        </div>
      </header>

      <main><Outlet /></main>

      <footer className="public-footer">
        <div className="public-footer-inner">
          <div>
            <div className="public-footer-brand">
              <img src={ppkptLogo} alt="" className="public-footer-logo" />
              <span className="brand-accent">Satgas PPKPT</span> Telkom University
            </div>
            <p className="public-footer-desc">
              Platform pelaporan dan penanganan kasus kekerasan di lingkungan kampus.
            </p>
          </div>

          <div>
            <h2>Navigasi</h2>
            <Link to="/">Beranda</Link>
            <Link to="/cara-melapor">Cara Melapor</Link>
            <Link to="/lapor">Buat Laporan</Link>
            <Link to="/cek-status">Cek Status</Link>
            <Link to="/login">Masuk Petugas</Link>
          </div>

          <div>
            <h2>Bantuan</h2>
            <p>Jika Anda dalam bahaya, hubungi 112 atau layanan darurat terdekat.</p>
            <p>Status laporan hanya dapat dibuka dengan kode tiket dan PIN.</p>
          </div>
        </div>

        <div className="public-footer-bottom">
          <div>© {currentYear} Satgas PPKPT Telkom University</div>
        </div>
      </footer>
    </div>
  )
}