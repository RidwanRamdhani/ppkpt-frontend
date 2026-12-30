import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'

export default function ReportSuccessPage() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const caseNumber = state?.caseNumber
  const pin = state?.pin
  async function copy() { await navigator.clipboard?.writeText(`Kode tiket: ${caseNumber}\nPIN: ${pin}`) }
  if (!caseNumber || !pin) {
    return <section className="card success-empty">
      <h1 className="success-title">Informasi laporan tidak tersedia</h1>
      <p className="success-copy">Kirim laporan terlebih dahulu untuk mendapatkan kode tiket dan PIN.</p>
      <div className="success-actions">
        <Link to="/lapor" className="btn btn-primary" style={{ textDecoration: 'none' }}>Buat Laporan</Link>
        <Link to="/cek-status" className="btn btn-outline" style={{ textDecoration: 'none' }}>Cek Status</Link>
      </div>
    </section>
  }
  return <section className="success-page"><div className="card success-card"><h1 className="success-title">Laporan berhasil dikirim</h1><p className="success-copy">Simpan kode tiket dan PIN berikut. Keduanya dikirim ke email Anda.</p><div className="success-codes"><div className="card success-code"><small>Kode tiket</small><div className="success-code-value">{caseNumber}</div></div><div className="card success-code"><small>PIN</small><div className="success-code-value">{pin}</div></div></div><div className="success-actions"><Button variant="outline" onClick={copy}>Salin kode dan PIN</Button><Button onClick={() => navigate('/cek-status')}>Cek Status Laporan</Button></div></div></section>
}
